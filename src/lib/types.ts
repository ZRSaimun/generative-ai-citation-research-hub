export type Role = 'admin' | 'collector' | 'reviewer' | 'viewer';
export type ProtocolStatus = 'passed' | 'failed' | 'pending';
export interface ResearchRun { id:string; prompt_code:string; platform:string; model_name:string|null; run_timestamp:string; response_text:string; response_markdown:string|null; source_urls:string[]; doi_urls:string[]; reported_references:unknown[]; protocol_status:ProtocolStatus; collection_notes:string|null; created_at:string; immutable_hash:string; }
export interface Prompt { id:string; prompt_code:string; title:string; full_prompt:string; domain:string; required_reference_count:number; created_at:string; }
export interface ResearchRunPayload { prompt_code:string; platform:string; model_name:string; run_timestamp:string; response_text:string; response_markdown:string; source_urls:string[]; doi_urls:string[]; reported_references:unknown[]; protocol_status:ProtocolStatus; collection_notes:string; }
export interface ResearchFile { id:string; file_number:number; display_name:string; original_file_name:string; mime_type:string; file_size:number; storage_path:string; sha256:string; description:string; uploaded_by:string; created_at:string; }
