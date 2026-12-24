import type {VercelRequest,VercelResponse} from '@vercel/node';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {decodeBase64Strict, prepareEvidence} from '../src/lib/evidenceHash';

// markdown_file_base64 carries the exact bytes of an attached Markdown file. Vercel's request body limit (about 4.5 MB) bounds it in practice.
const schema=z.object({prompt_code:z.string().regex(/^P(?:0[1-9]|[1-3][0-9]|40)$/),platform:z.string().min(1).max(80),model_name:z.string().max(160),run_timestamp:z.string().datetime({offset:true}),response_text:z.string().min(1),response_markdown:z.string().max(1000000),markdown_file_base64:z.string().max(4500000).optional(),source_urls:z.array(z.string().url()),doi_urls:z.array(z.string().url()),reported_references:z.array(z.unknown()),protocol_status:z.enum(['passed','failed','pending']),collection_notes:z.string().max(5000)});

export default async function handler(req:VercelRequest,res:VercelResponse){
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  const token=req.headers.authorization?.replace(/^Bearer\s+/i,'');
  if(!token)return res.status(401).json({error:'authentication_required'});
  const admin=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false}});
  const {data:{user},error:authError}=await admin.auth.getUser(token);
  if(authError||!user)return res.status(401).json({error:'invalid_token'});
  const parsed=schema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'validation_failed',details:parsed.error.flatten()});
  const {markdown_file_base64,...input}=parsed.data;

  // Same hashing rules as the browser form: attached Markdown bytes when present, otherwise the UTF-8 response text.
  let evidence;
  try{
    const markdownBytes=markdown_file_base64===undefined?null:decodeBase64Strict(markdown_file_base64);
    evidence=await prepareEvidence({responseText:input.response_text,markdownBytes,responseMarkdown:input.response_markdown});
  }catch(evidenceError){
    return res.status(400).json({error:'invalid_markdown_file',message:evidenceError instanceof Error?evidenceError.message:'The Markdown file could not be read.'});
  }
  const hash=evidence.hash;

  const {data:dup}=await admin.from('research_runs').select('id').eq('immutable_hash',hash).maybeSingle();
  if(dup)return res.status(409).json({error:'duplicate_hash',id:dup.id,hash});
  const {data, error}=await admin.from('research_runs').insert({...input,response_markdown:evidence.responseMarkdown,run_timestamp:new Date(input.run_timestamp).toISOString(),immutable_hash:hash,submitted_by:user.id}).select('id,immutable_hash').single();
  if(error)return res.status(500).json({error:'storage_failed'});
  await admin.from('audit_log').insert({user_id:user.id,action:'create',object_type:'research_run',object_id:data.id,details:{hash,hashed_source:evidence.hashedSource}});
  return res.status(201).json({id:data.id,hash:data.immutable_hash});
}
