import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { sha256 } from "../lib/hash";
import type { ResearchFile } from "../lib/types";
import FilePreviewModal from "./FilePreviewModal";
import "./research-cloud.css";

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const allowedExtensions = [
  "pdf",
  "txt",
  "md",
  "csv",
  "json",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "png",
  "jpg",
  "jpeg",
  "zip",
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function safeName(name: string) {
  return (
    name
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 180) || "research-file"
  );
}

export default function ResearchCloud() {
  const [files, setFiles] = useState<ResearchFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<ResearchFile | null>(null);
  const [viewer, setViewer] = useState<{ file: ResearchFile; url: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (location.hash === "#cloud-upload") {
      document
        .getElementById("cloud-upload")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      inputRef.current?.focus();
    }
  }, [location.hash]);
  async function loadFiles() {
    setLoading(true);
    const { data, error } = await supabase
      .from("research_files")
      .select("*")
      .order("file_number", { ascending: false });
    if (error) setError(error.message);
    setFiles((data ?? []) as ResearchFile[]);
    setLoading(false);
  }
  useEffect(() => {
    loadFiles();
  }, []);
  function chooseFile(file: File | null) {
    setError("");
    setReceipt(null);
    if (!file) {
      setSelected(null);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (file.size > MAX_FILE_SIZE) {
      setError("Files must be 50 MB or smaller.");
      return;
    }
    if (!allowedExtensions.includes(ext)) {
      setError(
        "This file type is not supported. Use PDF, Word, Excel, PowerPoint, Markdown, JSON, CSV, image, ZIP, or text files.",
      );
      return;
    }
    setSelected(file);
    if (!displayName) setDisplayName(file.name.replace(/\.[^.]+$/, ""));
  }
  async function upload(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setReceipt(null);
    if (!selected) {
      setError("Choose a research file first.");
      return;
    }
    if (!displayName.trim()) {
      setError("Give this file a clear research name.");
      return;
    }
    setBusy(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in before uploading research files.");
      const bytes = await selected.arrayBuffer();
      const hash = await sha256(bytes);
      const fileId = crypto.randomUUID();
      const path = `${user.id}/${fileId}-${safeName(selected.name)}`;
      const { error: uploadError } = await supabase.storage
        .from("research-files")
        .upload(path, selected, {
          contentType: selected.type || "application/octet-stream",
          upsert: false,
        });
      if (uploadError) throw uploadError;
      const { data, error: insertError } = await supabase
        .from("research_files")
        .insert({
          display_name: displayName.trim(),
          original_file_name: selected.name,
          mime_type: selected.type || "application/octet-stream",
          file_size: selected.size,
          storage_path: path,
          sha256: hash,
          description: description.trim(),
          uploaded_by: user.id,
        })
        .select("*")
        .single();
      if (insertError) {
        await supabase.storage.from("research-files").remove([path]);
        throw insertError;
      }
      const file = data as ResearchFile;
      setReceipt(file);
      setFiles((current) => [file, ...current]);
      setSelected(null);
      setDisplayName("");
      setDescription("");
      if (inputRef.current) inputRef.current.value = "";
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The file could not be uploaded.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function openFile(file: ResearchFile) {
    setError("");
    const { data, error } = await supabase.storage
      .from("research-files")
      .createSignedUrl(file.storage_path, 300);
    if (error || !data?.signedUrl) {
      setError(error?.message ?? "The file could not be opened.");
      return;
    }
    setViewer({ file, url: data.signedUrl });
  }
  return (
    <section>
      <div className="page-heading">
        <p className="eyebrow">RESEARCH CLOUD WORKSPACE</p>
        <h1>Your research files</h1>
        <p>
          Like a clean Word-style file home: every uploaded document gets a
          permanent number, name, date, type, and access button. Original files
          are stored unchanged.
        </p>
      </div>
      <div className="cloud-layout">
        <form id="cloud-upload" className="upload-form cloud-upload" onSubmit={upload}>
          <div className="cloud-form-title">
            <span className="cloud-icon">⌁</span>
            <div>
              <h2>Upload to research cloud</h2>
              <p>
                PDF, Word, Excel, PowerPoint, Markdown, JSON, CSV, images, ZIP,
                or text · maximum 50 MB
              </p>
            </div>
          </div>
          <label>
            Choose file
            <input
              ref={inputRef}
              type="file"
              onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
              accept=".pdf,.txt,.md,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip"
            />
          </label>
          {selected && (
            <div className="file-picked">
              <strong>{selected.name}</strong>
              <span>{formatBytes(selected.size)}</span>
            </div>
          )}
          <label>
            Research file name
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Claude P13 raw response"
              maxLength={200}
            />
          </label>
          <label>
            Notes <span className="hint">optional</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this file used for? Do not rewrite the file itself."
              maxLength={2000}
            />
          </label>
          {error && <div className="error">{error}</div>}
          {receipt && (
            <div className="success">
              <strong>File stored in the research cloud</strong>
              <span>
                File #{receipt.file_number} ·{" "}
                <code>{receipt.original_file_name}</code>
              </span>
              <span>
                SHA-256: <code>{receipt.sha256}</code>
              </span>
            </div>
          )}
          <button className="primary" disabled={busy} type="submit">
            {busy ? "Hashing and uploading…" : "Upload original file"}
          </button>
        </form>
        <div className="panel cloud-list">
          <div className="panel-head">
            <div>
              <p className="eyebrow">FILE LIBRARY</p>
              <h2>Saved research files</h2>
            </div>
            <span className="file-count">
              {files.length} file{files.length === 1 ? "" : "s"}
            </span>
          </div>
          {loading ? (
            <p>Loading your research cloud…</p>
          ) : files.length === 0 ? (
            <div className="empty">
              <span>⌁</span>
              <h3>No files uploaded yet</h3>
              <p>
                Upload your first Word file, raw response, workbook, or research
                document above.
              </p>
            </div>
          ) : (
            <div className="file-list">
              {files.map((file) => (
                <div className="file-card" key={file.id}>
                  <div className="file-number">#{file.file_number}</div>
                  <div className="file-card-main">
                    <strong>{file.display_name}</strong>
                    <span>
                      {file.original_file_name} · {formatBytes(file.file_size)}{" "}
                      · {new Date(file.created_at).toLocaleString("en-GB")}
                    </span>
                    {file.description && <small>{file.description}</small>}
                  </div>
                  <button
                    className="outline-button"
                    type="button"
                    onClick={() => openFile(file)}
                  >
                    View online
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="cloud-note">
        Files are append-only. The system keeps the original filename, bytes,
        timestamp, uploader, and SHA-256 receipt. It does not rewrite or
        silently correct your documents.
      </div>
      {viewer && <FilePreviewModal file={viewer.file} previewUrl={viewer.url} onClose={() => setViewer(null)} />}
    </section>
  );
}
