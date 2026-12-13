import { describe, expect, it, vi } from 'vitest';
import {
  VOYAGE_CONTEXTUAL_EMBEDDINGS_URL,
  estimateVoyageTokens,
  voyageContextualEmbed,
} from '../../src/modules/ai/providers/voyage.client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** A response that echoes one embedding per chunk in group order. */
function echoResponse(groups: string[][]) {
  return jsonResponse({
    data: groups.map((group, groupIndex) => ({
      index: groupIndex,
      data: group.map((_, chunkIndex) => ({
        index: chunkIndex,
        embedding: [groupIndex + 0.1, chunkIndex + 0.1],
      })),
    })),
    usage: { total_tokens: groups.flat().length * 4 },
  });
}

describe('voyageContextualEmbed', () => {
  it('recovers from underestimated multilingual tokens without losing chunk order or text', async () => {
    const chunks = Array.from({ length: 8 }, (_, index) =>
      `${index}: inteligencia artificial 人工智能`.repeat(40),
    );
    const accepted: string[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const { inputs } = JSON.parse(init?.body as string) as {
        inputs: string[][];
      };
      if (inputs.some((group) => group.length > 2)) {
        return jsonResponse(
          {
            detail:
              'The example has too many tokens and does not fit into the context window of 32000 tokens.',
          },
          400,
        );
      }
      accepted.push(...inputs.flat());
      return jsonResponse({
        data: inputs.map((group, index) => ({
          index,
          data: group.map((text, index) => ({
            index,
            embedding: [chunks.indexOf(text)],
          })),
        })),
        usage: { total_tokens: inputs.flat().length * 10 },
      });
    });
    const result = await voyageContextualEmbed({
      apiKey: 'voy_key',
      model: 'voyage-context-4',
      groups: [chunks.slice(0, 4), chunks.slice(4)],
      inputType: 'document',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(accepted).toEqual(chunks);
    expect(result.embeddings).toEqual(chunks.map((_, index) => [index]));
    expect(result.totalTokens).toBe(80);
    expect(fetchImpl).toHaveBeenCalledTimes(7);
  });

  it.each([400, 401, 429, 500])(
    'does not split unrelated HTTP %s failures',
    async (status) => {
      const fetchImpl = vi.fn(async () =>
        jsonResponse({ detail: 'Invalid input' }, status),
      );
      await expect(
        voyageContextualEmbed({
          apiKey: 'voy_key',
          model: 'voyage-context-4',
          groups: [['a', 'b']],
          inputType: 'document',
          fetchImpl: fetchImpl as unknown as typeof fetch,
        }),
      ).rejects.toHaveProperty('status', status === 500 ? 503 : status);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it('stops splitting an oversized individual chunk without truncating it', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ detail: 'Too many tokens for the context window' }, 400),
    );
    await expect(
      voyageContextualEmbed({
        apiKey: 'voy_key',
        model: 'voyage-context-4',
        groups: [['oversized chunk']],
        inputType: 'document',
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).rejects.toHaveProperty('status', 400);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('posts grouped inputs to the contextualized endpoint and flattens the result', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(init?.body as string) as { inputs: string[][] };
      return echoResponse(body.inputs);
    });

    const result = await voyageContextualEmbed({
      apiKey: 'voy_key',
      model: 'voyage-context-4',
      groups: [
        ['doc one chunk one', 'doc one chunk two'],
        ['doc two chunk one'],
      ],
      inputType: 'document',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(VOYAGE_CONTEXTUAL_EMBEDDINGS_URL);
    expect(init?.headers).toMatchObject({
      Authorization: 'Bearer voy_key',
    });
    expect(JSON.parse(init?.body as string)).toEqual({
      model: 'voyage-context-4',
      inputs: [
        ['doc one chunk one', 'doc one chunk two'],
        ['doc two chunk one'],
      ],
      input_type: 'document',
    });
    // Group order, then chunk order, with both orders taken from `index`.
    expect(result.embeddings).toEqual([
      [0.1, 0.1],
      [0.1, 1.1],
      [1.1, 0.1],
    ]);
    expect(result.totalTokens).toBe(12);
  });

  it('honors out-of-order group and chunk indices', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            index: 1,
            data: [{ index: 0, embedding: [2] }],
          },
          {
            index: 0,
            data: [
              { index: 1, embedding: [1, 2] },
              { index: 0, embedding: [1, 1] },
            ],
          },
        ],
        usage: { total_tokens: 7 },
      }),
    );

    const result = await voyageContextualEmbed({
      apiKey: 'voy_key',
      model: 'voyage-context-4',
      groups: [['a', 'b'], ['c']],
      inputType: 'query',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.embeddings).toEqual([[1, 1], [1, 2], [2]]);
    expect(result.totalTokens).toBe(7);
  });

  it('splits a group whose chunks exceed the token cap into requests that each stay under it', async () => {
    const requests: string[][][] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(init?.body as string) as { inputs: string[][] };
      requests.push(body.inputs);
      const requestIndex = requests.length - 1;
      return jsonResponse({
        data: body.inputs.map((group, groupIndex) => ({
          index: groupIndex,
          data: group.map((_, chunkIndex) => ({
            index: chunkIndex,
            embedding: [requestIndex, groupIndex, chunkIndex],
          })),
        })),
        usage: { total_tokens: 4 },
      });
    });

    // Four chunks of ~10,000 estimated tokens each: 40,000 in one group,
    // above the 30,000-token cap the endpoint enforces for pre-chunked
    // inputs (auto-chunking is what raises it to 120,000).
    const chunk = 'x'.repeat(40_000);
    const result = await voyageContextualEmbed({
      apiKey: 'voy_key',
      model: 'voyage-context-4',
      groups: [[chunk, chunk, chunk, chunk]],
      inputType: 'document',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    // The group is split into requests that respect the cap, and the batch
    // packer keeps each request under it too.
    expect(requests).toHaveLength(2);
    expect(
      requests.map((inputs) =>
        inputs
          .flat()
          .reduce((sum, text) => sum + estimateVoyageTokens(text), 0),
      ),
    ).toEqual([30_000, 10_000]);
    for (const inputs of requests) {
      const tokens = inputs
        .flat()
        .reduce((sum, text) => sum + estimateVoyageTokens(text), 0);
      expect(tokens).toBeLessThanOrEqual(30_000);
    }
    expect(result.embeddings).toEqual([
      [0, 0, 0],
      [0, 0, 1],
      [0, 0, 2],
      [1, 0, 0],
    ]);
  });

  it('short-circuits empty input and rejects a malformed response', async () => {
    const fetchImpl = vi.fn();
    await expect(
      voyageContextualEmbed({
        apiKey: 'voy_key',
        model: 'voyage-context-4',
        groups: [],
        inputType: 'document',
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }),
    ).resolves.toEqual({ embeddings: [], totalTokens: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();

    const malformed = vi.fn(async () => jsonResponse({ nope: true }));
    await expect(
      voyageContextualEmbed({
        apiKey: 'voy_key',
        model: 'voyage-context-4',
        groups: [['a']],
        inputType: 'document',
        fetchImpl: malformed as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({
      messageKey: 'errors.ai.voyage.invalidResponse',
    });
  });

  it('maps HTTP failures onto domain errors', async () => {
    const unauthorized = vi.fn(async () =>
      jsonResponse({ detail: 'invalid key' }, 401),
    );
    await expect(
      voyageContextualEmbed({
        apiKey: 'voy_key',
        model: 'voyage-context-4',
        groups: [['a']],
        inputType: 'document',
        fetchImpl: unauthorized as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({
      status: 401,
      messageKey: 'errors.ai.voyage.keyRejected',
    });
  });
});
