import { newId } from "../ids";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ImagePlus,
  LoaderCircle,
  Trash2,
} from "lucide-react";
import { api, body } from "../api";
import { ErrorBox, Modal, Success } from "./ui";

export interface DishImage {
  id: string;
  itemId: string;
  width: number;
  height: number;
  originalBytes: number;
  isCover: boolean;
  position: number;
  originalUrl: string;
  variants: {
    width: number;
    height: number;
    webp: string;
    jpeg: string;
    webpBytes: number;
    jpegBytes: number;
  }[];
}
export function DishPhoto({
  image,
  alt,
  sizes = "(max-width: 700px) 100vw, 360px",
  contain = false,
}: {
  image: DishImage;
  alt: string;
  sizes?: string;
  contain?: boolean;
}) {
  const largest = image.variants.at(-1)!;
  return (
    <picture className={`dish-photo ${contain ? "contain" : ""}`}>
      <source
        type="image/webp"
        srcSet={image.variants
          .map((variant) => `${variant.webp} ${variant.width}w`)
          .join(", ")}
        sizes={sizes}
      />
      <img
        src={largest.jpeg}
        srcSet={image.variants
          .map((variant) => `${variant.jpeg} ${variant.width}w`)
          .join(", ")}
        sizes={sizes}
        width={largest.width}
        height={largest.height}
        alt={alt}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
export function PhotoGallery({
  images,
  name,
  onClose,
}: {
  images: DishImage[];
  name: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, Math.max(0, images.length - 1));
  return (
    <Modal title={name} onClose={onClose}>
      <div className="photo-gallery">
        {images[index] && (
          <div className="gallery-main">
            <DishPhoto
              image={images[index]}
              alt={`${name}, photo ${index + 1}`}
              contain
              sizes="(max-width: 700px) 90vw, 900px"
            />
          </div>
        )}
        <div className="gallery-controls">
          <button
            className="icon-button"
            aria-label="Previous photo"
            disabled={index === 0}
            onClick={() => setSelected(index - 1)}
          >
            <ArrowLeft size={20} />
          </button>
          <span aria-live="polite">
            Photo {images.length ? index + 1 : 0} of {images.length}
          </span>
          <button
            className="icon-button"
            aria-label="Next photo"
            disabled={index + 1 >= images.length}
            onClick={() => setSelected(index + 1)}
          >
            <ArrowRight size={20} />
          </button>
        </div>
        <div className="gallery-thumbnails">
          {images.map((image, photoIndex) => (
            <button
              className="gallery-thumb"
              key={image.id}
              aria-label={`Show photo ${photoIndex + 1}`}
              aria-pressed={index === photoIndex}
              onClick={() => setSelected(photoIndex)}
            >
              <DishPhoto image={image} alt="" sizes="80px" />
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
interface PendingPhoto {
  id: string;
  file: File;
  url: string;
  status: "waiting" | "uploading" | "failed";
  error?: string;
}
export function DishPhotos({
  itemId,
  name,
  onChange,
  onBusy,
}: {
  itemId: string;
  name: string;
  onChange: (images: DishImage[]) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [images, setImages] = useState<DishImage[]>([]);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const [queue, setQueue] = useState<PendingPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [progress, setProgress] = useState({ completed: 0, total: 0 });
  const [gallery, setGallery] = useState(false);
  const [version, setVersion] = useState(0);
  const urls = useRef(new Map<string, string>());
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const changed = useRef(onChange);
  changed.current = onChange;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
      for (const url of urls.current.values()) URL.revokeObjectURL(url);
      urls.current.clear();
    };
  }, []);
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  function apply(next: DishImage[]) {
    if (!mounted.current) return;
    imagesRef.current = next;
    setImages(next);
    changed.current(next);
  }
  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setError("");
    void api<{ images: DishImage[] }>(`/admin/menu/items/${itemId}/images`, {
      signal: request.signal,
    })
      .then((result) => {
        if (!request.signal.aborted) apply(result.images);
      })
      .catch((error) => {
        if (!request.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, [itemId, version]);
  function forget(id: string) {
    const url = urls.current.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.current.delete(id);
    setQueue((previous) => previous.filter((item) => item.id !== id));
  }
  async function upload(entries: PendingPhoto[]) {
    if (busy || !entries.length) return;
    if (imagesRef.current.length + entries.length > 10) {
      setError(
        `There is room for ${Math.max(0, 10 - imagesRef.current.length)} more photos. Each dish can have up to 10.`,
      );
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    setProgress({ completed: 0, total: entries.length });
    const request = new AbortController();
    controller.current = request;
    let added = 0;
    try {
      for (const [index, entry] of entries.entries()) {
        if (request.signal.aborted) break;
        setQueue((previous) =>
          previous.map((item) =>
            item.id === entry.id
              ? { ...item, status: "uploading", error: undefined }
              : item,
          ),
        );
        const data = new FormData();
        data.append("image", entry.file);
        try {
          const result = await api<{ image: DishImage }>(
            `/admin/menu/items/${itemId}/images`,
            { method: "POST", body: data, signal: request.signal },
          );
          if (!mounted.current) break;
          apply(
            [...imagesRef.current, result.image].sort(
              (a, b) => a.position - b.position,
            ),
          );
          forget(entry.id);
          added++;
        } catch (error) {
          if (request.signal.aborted || !mounted.current) break;
          setQueue((previous) =>
            previous.map((item) =>
              item.id === entry.id
                ? { ...item, status: "failed", error: (error as Error).message }
                : item,
            ),
          );
        }
        if (mounted.current)
          setProgress({ completed: index + 1, total: entries.length });
      }
      if (mounted.current && added)
        setSuccess(
          `${added} photo${added === 1 ? "" : "s"} saved. Photos are stored permanently.`,
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function choose(files: FileList | null) {
    if (!files?.length || busy) return;
    const selected = Array.from(files);
    if (images.length + selected.length > 10) {
      setError(`Choose up to ${Math.max(0, 10 - images.length)} more photos.`);
      return;
    }
    if (
      selected.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      setError(
        "Choose JPEG, PNG, or WebP photos. Convert HEIC photos to JPEG before uploading.",
      );
      return;
    }
    if (selected.some((file) => file.size > 20 * 1024 * 1024)) {
      setError("Each photo must be 20 MB or smaller.");
      return;
    }
    const entries: PendingPhoto[] = selected.map((file) => {
      const id = newId();
      const url = URL.createObjectURL(file);
      urls.current.set(id, url);
      return { id, url, file, status: "waiting" };
    });
    setQueue((previous) => [...previous, ...entries]);
    void upload(entries);
  }
  async function action(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    setProgress({ completed: 0, total: 0 });
    try {
      await operation();
    } catch (error) {
      if (mounted.current) setError((error as Error).message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  const prefix = `/admin/menu/items/${itemId}/images`;
  return (
    <section className="dish-photos-section" aria-label="Dish photos">
      <div className="photo-section-header">
        <div>
          <h3>
            Dish photos <span className="count">{images.length}/10</span>
          </h3>
          <p>Choose one cover photo and add more views of the dish.</p>
        </div>
        <button
          className="button quiet"
          disabled={busy || loading}
          onClick={() => setVersion((value) => value + 1)}
        >
          Reload photos
        </button>
      </div>
      <p className="small muted">
        JPEG, PNG or WebP · up to 20 MB and 40 megapixels per photo. Originals
        stay private; optimized copies appear in the menu. Photo changes save
        immediately.
      </p>
      <ErrorBox message={error} />
      {success && <Success>{success}</Success>}
      <label
        className={`photo-upload ${busy || loading || images.length >= 10 ? "disabled" : ""}`}
      >
        <ImagePlus size={28} />
        <strong>{busy ? "Uploading and optimizing…" : "Add photos"}</strong>
        <span>Select several photos from your device</span>
        <input
          className="sr-only"
          aria-label="Choose dish photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={busy || loading || images.length >= 10}
          onChange={(event) => {
            choose(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {busy && progress.total > 0 && (
        <div className="upload-progress" role="status">
          <progress
            aria-label="Photo upload progress"
            max={progress.total}
            value={progress.completed}
          />
          <span>
            Processed {progress.completed} of {progress.total} photos
          </span>
        </div>
      )}
      {loading && <p role="status">Loading photos…</p>}
      {queue.length > 0 && (
        <div className="photo-upload-queue">
          {queue.map((entry) => (
            <div key={entry.id}>
              <img src={entry.url} alt="Selected photo preview" />
              <div>
                <strong>{entry.file.name}</strong>
                <span>
                  {entry.status === "uploading"
                    ? "Uploading and optimizing…"
                    : entry.status === "failed"
                      ? "Upload failed"
                      : "Waiting…"}
                </span>
                {entry.error && <p role="alert">{entry.error}</p>}
              </div>
              {entry.status === "failed" && (
                <>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => void upload([entry])}
                  >
                    Retry
                  </button>
                  <button
                    className="icon-button"
                    disabled={busy}
                    aria-label={`Remove selected ${entry.file.name}`}
                    onClick={() => forget(entry.id)}
                  >
                    <Trash2 size={18} />
                  </button>
                </>
              )}
              {entry.status === "uploading" && (
                <LoaderCircle className="spin" size={20} />
              )}
            </div>
          ))}
        </div>
      )}
      <div className="dish-photo-grid">
        {images.map((image, index) => (
          <article className="admin-photo" key={image.id}>
            <button
              className="photo-preview-button"
              aria-label={`Preview photo ${index + 1}`}
              onClick={() => setGallery(true)}
            >
              <DishPhoto
                image={image}
                alt={`${name}, photo ${index + 1}`}
                sizes="180px"
              />
            </button>
            <div className="admin-photo-label">
              <strong>Photo {index + 1}</strong>
              {image.isCover && (
                <span className="status active">
                  <Check size={13} />
                  Cover
                </span>
              )}
            </div>
            <div className="admin-photo-actions">
              <button
                className="button secondary"
                disabled={busy || image.isCover}
                onClick={() =>
                  void action(async () => {
                    const result = await api<{ images: DishImage[] }>(
                      `${prefix}/${image.id}/cover`,
                      { method: "PATCH" },
                    );
                    apply(result.images);
                  })
                }
              >
                {image.isCover ? "Cover photo" : "Set as cover"}
              </button>
              <div>
                <button
                  className="icon-button"
                  disabled={busy || index === 0}
                  aria-label={`Move photo ${index + 1} earlier`}
                  onClick={() =>
                    void action(async () => {
                      const reordered = [...images];
                      [reordered[index - 1], reordered[index]] = [
                        reordered[index],
                        reordered[index - 1],
                      ];
                      const result = await api<{ images: DishImage[] }>(
                        `${prefix}/order`,
                        {
                          method: "PATCH",
                          body: body({
                            imageIds: reordered.map((item) => item.id),
                          }),
                        },
                      );
                      apply(result.images);
                    })
                  }
                >
                  <ArrowLeft size={17} />
                </button>
                <button
                  className="icon-button"
                  disabled={busy || index === images.length - 1}
                  aria-label={`Move photo ${index + 1} later`}
                  onClick={() =>
                    void action(async () => {
                      const reordered = [...images];
                      [reordered[index], reordered[index + 1]] = [
                        reordered[index + 1],
                        reordered[index],
                      ];
                      const result = await api<{ images: DishImage[] }>(
                        `${prefix}/order`,
                        {
                          method: "PATCH",
                          body: body({
                            imageIds: reordered.map((item) => item.id),
                          }),
                        },
                      );
                      apply(result.images);
                    })
                  }
                >
                  <ArrowRight size={17} />
                </button>
              </div>
              <div>
                <button
                  className="icon-button"
                  disabled={busy}
                  aria-label={`Download original photo ${index + 1}`}
                  onClick={() =>
                    void action(async () => {
                      const data = await api<Blob>(
                        image.originalUrl.replace(/^\/api/, ""),
                        {},
                        true,
                        "blob",
                      );
                      const url = URL.createObjectURL(data);
                      const anchor = document.createElement("a");
                      anchor.href = url;
                      anchor.download = `dish-original.${data.type === "image/png" ? "png" : data.type === "image/webp" ? "webp" : "jpg"}`;
                      anchor.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    })
                  }
                >
                  <Download size={17} />
                </button>
                <button
                  className="icon-button danger"
                  disabled={busy}
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove this photo permanently, including its original?",
                      )
                    )
                      void action(async () => {
                        const result = await api<{ images: DishImage[] }>(
                          `${prefix}/${image.id}`,
                          { method: "DELETE" },
                        );
                        apply(result.images);
                      });
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!loading && images.length === 0 && (
        <p className="photo-empty">
          No photos yet. Add a clear photo of this dish to help guests choose.
        </p>
      )}
      {images.length > 0 && (
        <button
          className="button secondary full"
          disabled={busy}
          onClick={() => setGallery(true)}
        >
          Preview dish gallery
        </button>
      )}
      {gallery && (
        <PhotoGallery
          images={images}
          name={name}
          onClose={() => setGallery(false)}
        />
      )}
    </section>
  );
}
