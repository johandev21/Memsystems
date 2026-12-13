CREATE TYPE "public"."agent_access_level" AS ENUM('on', 'read_only', 'off');--> statement-breakpoint
CREATE TYPE "public"."agent_confirm_policy" AS ENUM('never', 'ask');--> statement-breakpoint
CREATE TYPE "public"."agent_soft_delete_policy" AS ENUM('ask', 'allow');--> statement-breakpoint
CREATE TYPE "public"."chat_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TYPE "public"."generation_status" AS ENUM('streaming', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."grounding_mode" AS ENUM('strict', 'moderate', 'free');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('pending', 'processing', 'ready', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."retrieval_trace_kind" AS ENUM('chat', 'generation');--> statement-breakpoint
CREATE TYPE "public"."source_added_via" AS ENUM('manual', 'ai_search');--> statement-breakpoint
CREATE TYPE "public"."source_kind" AS ENUM('text', 'url', 'file');--> statement-breakpoint
CREATE TYPE "public"."source_modality" AS ENUM('document', 'image', 'audio', 'video', 'code', 'dataset', 'slides', 'ebook');--> statement-breakpoint
CREATE TYPE "public"."source_processing_stage" AS ENUM('uploading', 'extracting', 'transcribing', 'analyzing_visuals', 'indexing');--> statement-breakpoint
CREATE TYPE "public"."source_processing_status" AS ENUM('pending', 'processing', 'ready', 'degraded', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."source_segment_kind" AS ENUM('text', 'heading', 'code', 'table', 'formula', 'visual_description', 'transcript');--> statement-breakpoint
CREATE TYPE "public"."source_upload_intent_status" AS ENUM('pending', 'uploaded', 'consuming', 'consumed', 'expired');--> statement-breakpoint
CREATE TYPE "public"."study_material_kind" AS ENUM('quiz', 'simple_flashcard', 'roadmap', 'mind_map', 'slides', 'audio_overview');--> statement-breakpoint
CREATE TABLE "agent_audit_logs" (
	"id" varchar PRIMARY KEY NOT NULL,
	"agent_key_id" varchar,
	"tool_name" varchar(100) NOT NULL,
	"args" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" varchar(20) NOT NULL,
	"error_message" text,
	"duration_ms" integer,
	"notebook_id" varchar,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agent_keys" (
	"id" varchar PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"key_hash" varchar(64) NOT NULL,
	"key_prefix" varchar(16) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used_at" timestamp,
	"revoked_at" timestamp,
	CONSTRAINT "agent_keys_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "agent_pending_actions" (
	"id" varchar PRIMARY KEY NOT NULL,
	"agent_key_id" varchar,
	"tool_name" varchar(100) NOT NULL,
	"notebook_id" varchar,
	"target_type" varchar(40) NOT NULL,
	"target_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"summary" text NOT NULL,
	"payload" jsonb,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"resolved_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" text PRIMARY KEY DEFAULT 'global' NOT NULL,
	"indexing_representation" varchar(200),
	"agent_soft_delete_policy" "agent_soft_delete_policy" DEFAULT 'ask' NOT NULL,
	"agent_permanent_delete_policy" "agent_confirm_policy" DEFAULT 'never' NOT NULL,
	"agent_resource_delete_policy" "agent_confirm_policy" DEFAULT 'never' NOT NULL,
	"agent_notebook_access_default" "agent_access_level" DEFAULT 'on' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_requests" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"kind" "study_material_kind" NOT NULL,
	"brief" text DEFAULT '' NOT NULL,
	"source_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"generation_options" jsonb,
	"target_folder_id" varchar,
	"status" "generation_status" DEFAULT 'streaming' NOT NULL,
	"grounding_mode" "grounding_mode" DEFAULT 'strict' NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" varchar PRIMARY KEY NOT NULL,
	"type" varchar(100) NOT NULL,
	"group_key" varchar(255),
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "job_status" DEFAULT 'pending' NOT NULL,
	"result" jsonb,
	"last_error" text,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 3 NOT NULL,
	"backoff_base_ms" integer DEFAULT 5000 NOT NULL,
	"next_attempt_at" timestamp,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_chat_messages" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"parent_id" varchar,
	"preferred_child_id" varchar,
	"preferred_child_initialized" boolean DEFAULT false NOT NULL,
	"role" "chat_role" NOT NULL,
	"content" text NOT NULL,
	"reasoning" text,
	"parts" jsonb,
	"metadata" jsonb,
	"grounding_mode" "grounding_mode" DEFAULT 'strict' NOT NULL,
	"cited_source_ids" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebook_folders" (
	"id" varchar PRIMARY KEY NOT NULL,
	"name" varchar(50) NOT NULL,
	"parent_id" varchar,
	"deleted_at" timestamp,
	"trashed_with_folder_id" varchar,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notebooks" (
	"id" varchar PRIMARY KEY NOT NULL,
	"title" varchar(50) NOT NULL,
	"description" varchar(500) DEFAULT '' NOT NULL,
	"icon" varchar(50) DEFAULT 'notebook' NOT NULL,
	"folder_id" varchar,
	"banner" varchar(2000),
	"banner_variants" jsonb,
	"banner_focal_point" jsonb,
	"grounding_mode" "grounding_mode" DEFAULT 'strict' NOT NULL,
	"selected_chat_message_id" varchar,
	"agent_access" "agent_access_level",
	"deleted_at" timestamp,
	"trashed_with_folder_id" varchar,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "retrieval_traces" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"kind" "retrieval_trace_kind" NOT NULL,
	"chat_message_id" varchar,
	"generation_request_id" varchar,
	"grounding_mode" "grounding_mode" DEFAULT 'strict' NOT NULL,
	"query" text NOT NULL,
	"trace" jsonb NOT NULL,
	"latency_ms" integer NOT NULL,
	"embedding_input_tokens" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_chunks" (
	"id" varchar PRIMARY KEY NOT NULL,
	"source_id" varchar NOT NULL,
	"notebook_id" varchar NOT NULL,
	"chunk_index" integer NOT NULL,
	"source_version_id" varchar,
	"segment_ids" jsonb,
	"locator" jsonb,
	"chunking_version" integer,
	"content_hash" varchar(64),
	"content" text NOT NULL,
	"heading_path" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"source_kind" "source_kind" NOT NULL,
	"context_header" text DEFAULT '' NOT NULL,
	"searchable_text" text NOT NULL,
	"search_vector" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', "source_chunks"."searchable_text")) STORED,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_folders" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"parent_id" varchar,
	"name" varchar(200) NOT NULL,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_segments" (
	"id" varchar PRIMARY KEY NOT NULL,
	"source_version_id" varchar NOT NULL,
	"ordinal" integer NOT NULL,
	"kind" "source_segment_kind" NOT NULL,
	"content" text NOT NULL,
	"locator" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_upload_intents" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"storage_key" varchar(1000) NOT NULL,
	"filename" varchar(500) NOT NULL,
	"content_type" varchar(200) NOT NULL,
	"expected_bytes" integer NOT NULL,
	"expected_sha256" varchar(64),
	"uploaded_bytes" integer,
	"uploaded_sha256" varchar(64),
	"status" "source_upload_intent_status" DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"consumed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "source_versions" (
	"id" varchar PRIMARY KEY NOT NULL,
	"source_id" varchar NOT NULL,
	"artifact_key" varchar(1000),
	"content_hash" varchar(64) NOT NULL,
	"extractor_id" varchar(200) NOT NULL,
	"extractor_version" varchar(50) NOT NULL,
	"normalization_version" integer NOT NULL,
	"model_provider" varchar(100),
	"model_id" varchar(200),
	"status" "source_processing_status" DEFAULT 'pending' NOT NULL,
	"quality" jsonb,
	"error_code" varchar(100),
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"kind" "source_kind" NOT NULL,
	"modality" "source_modality",
	"processing_status" "source_processing_status" DEFAULT 'pending' NOT NULL,
	"processing_stage" "source_processing_stage",
	"current_version_id" varchar,
	"processing_error_code" varchar(100),
	"processing_error_message" text,
	"added_via" "source_added_via" DEFAULT 'manual' NOT NULL,
	"metadata" jsonb,
	"title" varchar(500) NOT NULL,
	"raw_text" text NOT NULL,
	"url" text,
	"s3_key" varchar(1000),
	"content_type" varchar(200),
	"file_size" integer,
	"sha256" varchar(64),
	"content_hash" varchar(64),
	"canonical_url" text,
	"fetched_url" text,
	"http_status" integer,
	"fetched_at" timestamp,
	"etag" varchar(200),
	"last_modified" varchar(100),
	"extraction_method" varchar(20),
	"extractor_version" varchar(20),
	"normalization_version" integer,
	"robots_decision" varchar(20),
	"folder_id" varchar,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_material_audio" (
	"study_material_id" varchar PRIMARY KEY NOT NULL,
	"audio" "bytea" NOT NULL,
	"content_type" varchar(100) DEFAULT 'audio/wav' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_material_folders" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"parent_id" varchar,
	"name" varchar(200) NOT NULL,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_materials" (
	"id" varchar PRIMARY KEY NOT NULL,
	"notebook_id" varchar NOT NULL,
	"kind" "study_material_kind" NOT NULL,
	"title" varchar(200) DEFAULT 'Untitled' NOT NULL,
	"folder_id" varchar,
	"content" jsonb NOT NULL,
	"options" jsonb,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agent_audit_logs" ADD CONSTRAINT "agent_audit_logs_agent_key_id_agent_keys_id_fk" FOREIGN KEY ("agent_key_id") REFERENCES "public"."agent_keys"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_pending_actions" ADD CONSTRAINT "agent_pending_actions_agent_key_id_agent_keys_id_fk" FOREIGN KEY ("agent_key_id") REFERENCES "public"."agent_keys"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_requests" ADD CONSTRAINT "generation_requests_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generation_requests" ADD CONSTRAINT "generation_requests_target_folder_id_study_material_folders_id_fk" FOREIGN KEY ("target_folder_id") REFERENCES "public"."study_material_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notebook_chat_messages" ADD CONSTRAINT "notebook_chat_messages_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notebook_chat_messages" ADD CONSTRAINT "notebook_chat_messages_parent_id_notebook_chat_messages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notebook_chat_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notebook_folders" ADD CONSTRAINT "notebook_folders_parent_id_notebook_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."notebook_folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notebooks" ADD CONSTRAINT "notebooks_folder_id_notebook_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."notebook_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notebooks" ADD CONSTRAINT "notebooks_selected_chat_message_id_notebook_chat_messages_id_fk" FOREIGN KEY ("selected_chat_message_id") REFERENCES "public"."notebook_chat_messages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retrieval_traces" ADD CONSTRAINT "retrieval_traces_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_chunks" ADD CONSTRAINT "source_chunks_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_chunks" ADD CONSTRAINT "source_chunks_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_chunks" ADD CONSTRAINT "source_chunks_source_version_id_source_versions_id_fk" FOREIGN KEY ("source_version_id") REFERENCES "public"."source_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_folders" ADD CONSTRAINT "source_folders_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_folders" ADD CONSTRAINT "source_folders_parent_id_source_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."source_folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_segments" ADD CONSTRAINT "source_segments_source_version_id_source_versions_id_fk" FOREIGN KEY ("source_version_id") REFERENCES "public"."source_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_upload_intents" ADD CONSTRAINT "source_upload_intents_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_versions" ADD CONSTRAINT "source_versions_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_current_version_id_source_versions_id_fk" FOREIGN KEY ("current_version_id") REFERENCES "public"."source_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_folder_id_source_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."source_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_material_audio" ADD CONSTRAINT "study_material_audio_study_material_id_study_materials_id_fk" FOREIGN KEY ("study_material_id") REFERENCES "public"."study_materials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_material_folders" ADD CONSTRAINT "study_material_folders_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_material_folders" ADD CONSTRAINT "study_material_folders_parent_id_study_material_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."study_material_folders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_materials" ADD CONSTRAINT "study_materials_notebook_id_notebooks_id_fk" FOREIGN KEY ("notebook_id") REFERENCES "public"."notebooks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_materials" ADD CONSTRAINT "study_materials_folder_id_study_material_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."study_material_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_audit_logs_created_at_idx" ON "agent_audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "agent_audit_logs_agent_key_id_idx" ON "agent_audit_logs" USING btree ("agent_key_id");--> statement-breakpoint
CREATE INDEX "agent_keys_revoked_at_idx" ON "agent_keys" USING btree ("revoked_at");--> statement-breakpoint
CREATE INDEX "agent_keys_last_used_at_idx" ON "agent_keys" USING btree ("last_used_at");--> statement-breakpoint
CREATE INDEX "agent_pending_actions_status_idx" ON "agent_pending_actions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "agent_pending_actions_expires_at_idx" ON "agent_pending_actions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "generation_requests_notebook_id_idx" ON "generation_requests" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "generation_requests_target_folder_id_idx" ON "generation_requests" USING btree ("target_folder_id");--> statement-breakpoint
CREATE INDEX "jobs_status_next_attempt_at_idx" ON "jobs" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "jobs_group_key_idx" ON "jobs" USING btree ("group_key");--> statement-breakpoint
CREATE INDEX "jobs_type_idx" ON "jobs" USING btree ("type");--> statement-breakpoint
CREATE INDEX "notebook_chat_messages_notebook_id_idx" ON "notebook_chat_messages" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "notebook_chat_messages_created_at_idx" ON "notebook_chat_messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "notebook_chat_messages_parent_id_idx" ON "notebook_chat_messages" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "notebook_folders_parent_id_idx" ON "notebook_folders" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "notebook_folders_name_idx" ON "notebook_folders" USING btree ("name");--> statement-breakpoint
CREATE INDEX "notebook_folders_deleted_at_idx" ON "notebook_folders" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "notebooks_folder_id_idx" ON "notebooks" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "notebooks_deleted_at_idx" ON "notebooks" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "retrieval_traces_notebook_id_created_at_idx" ON "retrieval_traces" USING btree ("notebook_id","created_at");--> statement-breakpoint
CREATE INDEX "retrieval_traces_chat_message_id_idx" ON "retrieval_traces" USING btree ("chat_message_id");--> statement-breakpoint
CREATE INDEX "retrieval_traces_generation_request_id_idx" ON "retrieval_traces" USING btree ("generation_request_id");--> statement-breakpoint
CREATE INDEX "source_chunks_source_id_chunk_index_idx" ON "source_chunks" USING btree ("source_id","chunk_index");--> statement-breakpoint
CREATE INDEX "source_chunks_notebook_id_idx" ON "source_chunks" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "source_chunks_embedding_idx" ON "source_chunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "source_chunks_search_vector_idx" ON "source_chunks" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "source_folders_notebook_id_idx" ON "source_folders" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "source_folders_parent_id_idx" ON "source_folders" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "source_folders_deleted_at_idx" ON "source_folders" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "source_segments_source_version_id_idx" ON "source_segments" USING btree ("source_version_id");--> statement-breakpoint
CREATE INDEX "source_segments_source_version_ordinal_idx" ON "source_segments" USING btree ("source_version_id","ordinal");--> statement-breakpoint
CREATE INDEX "source_upload_intents_notebook_id_idx" ON "source_upload_intents" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "source_upload_intents_status_expires_at_idx" ON "source_upload_intents" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "source_versions_source_id_idx" ON "source_versions" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "source_versions_status_idx" ON "source_versions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "source_versions_content_hash_idx" ON "source_versions" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "sources_notebook_id_idx" ON "sources" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "sources_folder_id_idx" ON "sources" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "sources_kind_idx" ON "sources" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "sources_modality_idx" ON "sources" USING btree ("modality");--> statement-breakpoint
CREATE INDEX "sources_processing_status_idx" ON "sources" USING btree ("processing_status");--> statement-breakpoint
CREATE INDEX "sources_content_hash_idx" ON "sources" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "sources_deleted_at_idx" ON "sources" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "study_material_folders_notebook_id_idx" ON "study_material_folders" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "study_material_folders_parent_id_idx" ON "study_material_folders" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "study_material_folders_deleted_at_idx" ON "study_material_folders" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "study_materials_notebook_id_idx" ON "study_materials" USING btree ("notebook_id");--> statement-breakpoint
CREATE INDEX "study_materials_kind_idx" ON "study_materials" USING btree ("kind");--> statement-breakpoint
CREATE INDEX "study_materials_title_idx" ON "study_materials" USING btree ("title");--> statement-breakpoint
CREATE INDEX "study_materials_folder_id_idx" ON "study_materials" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "study_materials_deleted_at_idx" ON "study_materials" USING btree ("deleted_at");