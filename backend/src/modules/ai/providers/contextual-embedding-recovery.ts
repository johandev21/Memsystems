import { Logger } from '@nestjs/common';
import { DomainError } from '../../../common/errors/domain-error';

const logger = new Logger('ContextualEmbeddingRecovery');

interface ContextualResult {
  embeddings: number[][];
  totalTokens: number;
}

export async function recoverContextualBatch(
  batch: string[][],
  request: (batch: string[][]) => Promise<ContextualResult>,
): Promise<ContextualResult> {
  try {
    return await request(batch);
  } catch (error) {
    if (
      !(error instanceof DomainError) ||
      error.status !== 400 ||
      !/context window|too many tokens|maximum.*tokens/i.test(error.message)
    ) {
      throw error;
    }

    const groups = batch.filter((group) => group.length > 0);
    let left: string[][];
    let right: string[][];
    if (groups.length > 1) {
      const middle = Math.ceil(groups.length / 2);
      left = groups.slice(0, middle);
      right = groups.slice(middle);
    } else if (groups[0]?.length > 1) {
      const middle = Math.ceil(groups[0].length / 2);
      left = [groups[0].slice(0, middle)];
      right = [groups[0].slice(middle)];
    } else {
      throw error;
    }

    logger.warn(
      `Context window exceeded; splitting ${groups.length} group(s), ${groups.flat().length} chunk(s) into smaller contextual requests.`,
    );
    const first = await recoverContextualBatch(left, request);
    const second = await recoverContextualBatch(right, request);
    return {
      embeddings: [...first.embeddings, ...second.embeddings],
      totalTokens: first.totalTokens + second.totalTokens,
    };
  }
}
