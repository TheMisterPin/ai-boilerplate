import {
  useState,
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";
import { UploadCloud, FileText, RefreshCw, Trash2 } from "lucide-react";
import { Modal, Filters, Table } from "./shared";
import { Button } from "./ui/button";
import type { DocumentRecord as Doc } from "@/lib/demo";
import {
  fetchDocuments,
  removeDocument,
  uploadDocument,
} from "@/lib/client/documents";
import { LIMITS } from "@/lib/security/limits";

function Upload({ add }: { add: (file: File) => void }) {
  const [drag, set] = useState(false),
    [error, warn] = useState("");
  const maxMb = Math.round(LIMITS.maxUploadBytes / 1024 / 1024);
  function accept(files: FileList | null) {
    warn("");
    for (const f of Array.from(files || [])) {
      if (
        !/\.(pdf|txt|md)$/i.test(f.name) ||
        !f.size ||
        f.size > LIMITS.maxUploadBytes
      ) {
        warn(
          `Skipped invalid files. Choose non-empty PDF, TXT or MD files up to ${maxMb} MB.`,
        );
        continue;
      }
      add(f);
    }
  }
  return (
    <div>
      <label
        className={`relative cursor-pointer justify-items-center rounded-xl border border-dashed border-primary/50 p-7 text-center focus-within:ring-2 ${drag ? "bg-primary/10" : "bg-muted"}`}
        onDragOver={(e) => {
          e.preventDefault();
          set(true);
        }}
        onDragLeave={() => set(false)}
        onDrop={(e) => {
          e.preventDefault();
          set(false);
          accept(e.dataTransfer.files);
        }}
      >
        <UploadCloud
          className="text-primary"
          style={{ width: 28, height: 28 }}
        />
        Drop documents here or browse files
        <small>
          PDF, TXT or MD · {Math.round(LIMITS.maxUploadBytes / 1024 / 1024)} MB
          max · Indexed per visitor session
        </small>
        <input
          aria-label="Upload documents"
          className="absolute inset-0 cursor-pointer opacity-0"
          type="file"
          multiple
          accept=".pdf,.txt,.md"
          onChange={(e) => {
            accept(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {error && (
        <p className="mt-2 text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Preview({ doc }: { doc: Doc }) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!doc.file || !doc.name.toLowerCase().endsWith(".pdf")) return;
    const link = URL.createObjectURL(
      doc.file.slice(0, doc.file.size, "application/pdf"),
    );
    set(link);
    return () => URL.revokeObjectURL(link);
  }, [doc]);
  return url ? (
    <object data={url} type="application/pdf" className="h-[55vh] w-full">
      <a className="link" href={url} download={doc.name}>
        Download local PDF
      </a>
    </object>
  ) : (
    <p className="whitespace-pre-wrap break-words">
      {doc.body ||
        doc.error ||
        "No readable text found. Please replace this document."}
    </p>
  );
}

export function Library({
  docs,
  set,
}: {
  docs: Doc[];
  set: Dispatch<SetStateAction<Doc[]>>;
}) {
  const [q, search] = useState(""),
    [status, filter] = useState("All statuses"),
    [active, select] = useState<number>(),
    [remove, confirm] = useState(false),
    [busyId, setBusy] = useState<string>(),
    [notice, notify] = useState("");
  const doc = docs.find((d) => d.id === active),
    list = docs.filter(
      (d) =>
        d.name.toLowerCase().includes(q.toLowerCase()) &&
        (status === "All statuses" || d.status === status),
    ),
    seeded = useRef(false);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    fetchDocuments(true)
      .then((rows) => set(rows))
      .catch((error) =>
        notify(error instanceof Error ? error.message : "Failed to sync documents."),
      );
  }, [set]);

  async function add(file: File) {
    const tempId = Date.now();
    const row: Doc = {
      id: tempId,
      file,
      name: file.name,
      date: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      size: Math.ceil(file.size / 1024) + " KB",
      status: "Uploading",
      body: "",
    };
    filter("All statuses");
    search("");
    notify("");
    set((rows) => [row, ...rows]);
    try {
      setBusy(String(tempId));
      const saved = await uploadDocument(file);
      set((rows) => rows.map((d) => (d.id === tempId ? { ...saved, file } : d)));
    } catch (error) {
      set((rows) =>
        rows.map((d) =>
          d.id === tempId
            ? {
                ...d,
                status: "Failed",
                error:
                  error instanceof Error ? error.message : "Upload failed.",
              }
            : d,
        ),
      );
    } finally {
      setBusy(undefined);
    }
  }

  async function reprocess(item: Doc) {
    if (!item.file && !item.serverId) return;
    notify("");
    set((rows) =>
      rows.map((d) => (d.id === item.id ? { ...d, status: "Processing" } : d)),
    );
    try {
      setBusy(item.serverId || String(item.id));
      if (item.file) {
        const saved = await uploadDocument(item.file, item.serverId);
        set((rows) =>
          rows.map((d) =>
            d.id === item.id ? { ...saved, file: item.file } : d,
          ),
        );
      } else {
        throw new Error(
          "Original file is not available in this browser session. Re-upload to reprocess.",
        );
      }
    } catch (error) {
      set((rows) =>
        rows.map((d) =>
          d.id === item.id
            ? {
                ...d,
                status: "Failed",
                error:
                  error instanceof Error ? error.message : "Reprocess failed.",
              }
            : d,
        ),
      );
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <div className="stack">
      <Upload add={add} />
      {notice && (
        <p className="text-destructive" role="alert">
          {notice}
        </p>
      )}
      <Filters
        query={q}
        search={search}
        status={status}
        filter={filter}
        options={[
          "All statuses",
          "Indexed",
          "Processing",
          "Uploading",
          "Failed",
        ]}
      />
      <section className="panel">
        {list.length ? (
          <Table
            columns={[
              "File name",
              "Type",
              "Size",
              "Status",
              "Uploaded",
              "Actions",
            ]}
          >
            {list.map((d) => (
              <tr key={d.id}>
                <td>
                  <button
                    className="row max-w-72 text-left hover:text-primary"
                    onClick={() => {
                      select(d.id);
                      confirm(false);
                    }}
                  >
                    <FileText className="text-primary" />
                    <span className="truncate">{d.name}</span>
                  </button>
                </td>
                <td>{d.name.split(".").pop()?.toUpperCase()}</td>
                <td>{d.size}</td>
                <td aria-live="polite">
                  <span
                    className={`pill ${d.status === "Indexed" ? "text-success" : d.status === "Failed" ? "text-destructive" : "text-primary"}`}
                  >
                    {d.status}
                  </span>
                </td>
                <td>{d.date}</td>
                <td>
                  <div className="row">
                    <button
                      className="icon"
                      title={`Reprocess ${d.name}`}
                      disabled={
                        ["Uploading", "Processing"].includes(d.status) ||
                        busyId === (d.serverId || String(d.id))
                      }
                      onClick={() => reprocess(d)}
                    >
                      <RefreshCw
                        className={
                          d.status === "Processing" ? "animate-spin" : ""
                        }
                      />
                    </button>
                    <button
                      className="icon"
                      title={`Delete ${d.name}`}
                      onClick={() => {
                        select(d.id);
                        confirm(true);
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="p-10 text-center">No documents found.</p>
        )}
      </section>
      <p>
        Documents are extracted, chunked, and retrieved with local BM25 for this
        visitor session. Cold serverless starts may require a refresh to re-seed
        demo docs.
      </p>
      <Modal
        title={doc ? (remove ? "Delete document?" : doc.name) : ""}
        close={() => select(undefined)}
      >
        {doc &&
          (remove ? (
            <>
              <p className="break-all">
                Remove {doc.name} from this session’s knowledge base?
              </p>
              <Button
                onClick={async () => {
                  try {
                    if (doc.serverId) await removeDocument(doc.serverId);
                    set((rows) => rows.filter((d) => d.id !== active));
                    select(undefined);
                  } catch (error) {
                    notify(
                      error instanceof Error
                        ? error.message
                        : "Delete failed.",
                    );
                  }
                }}
              >
                Delete document
              </Button>
            </>
          ) : (
            <Preview doc={doc} />
          ))}
      </Modal>
    </div>
  );
}
