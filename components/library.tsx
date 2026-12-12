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
import { processDocument } from "@/lib/simulation";
function Upload({ add }: { add: (file: File) => void }) {
  const [drag, set] = useState(false),
    [error, warn] = useState("");
  function accept(files: FileList | null) {
    warn("");
    for (const f of Array.from(files || [])) {
      if (!/\.(pdf|txt|md)$/i.test(f.name) || !f.size || f.size > 10485760) {
        warn(
          "Skipped invalid files. Choose non-empty PDF, TXT or MD files up to 10 MB.",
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
        <small>PDF, TXT or MD · 10 MB max · Local demo only</small>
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
      {doc.body || "No readable text found. Please replace this document."}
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
    [remove, confirm] = useState(false);
  const doc = docs.find((d) => d.id === active),
    list = docs.filter(
      (d) =>
        d.name.toLowerCase().includes(q.toLowerCase()) &&
        (status === "All statuses" || d.status === status),
    ),
    counter = useRef(0);
  function replace(item: Doc) {
    set((rows) => rows.map((d) => (d.id === item.id ? item : d)));
  }
  function add(file: File) {
    const row: Doc = {
      id: Date.now() * 100 + counter.current++,
      file,
      name: file.name,
      date: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      size: Math.ceil(file.size / 1024) + " KB",
      status: "Uploading",
      body: "Local preview",
    };
    filter("All statuses");
    search("");
    set((rows) => [row, ...rows]);
    processDocument(row, replace);
  }
  return (
    <div className="stack">
      <Upload add={add} />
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
                      disabled={["Uploading", "Processing"].includes(d.status)}
                      onClick={() => processDocument(d, replace)}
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
        Uploads simulate indexing. Only the sample documents supply scripted
        answers.
      </p>
      <Modal
        title={doc ? (remove ? "Delete document?" : doc.name) : ""}
        close={() => select(undefined)}
      >
        {doc &&
          (remove ? (
            <>
              <p className="break-all">
                Remove {doc.name} from this demo session?
              </p>
              <Button
                onClick={() => {
                  set((rows) => rows.filter((d) => d.id !== active));
                  select(undefined);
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
