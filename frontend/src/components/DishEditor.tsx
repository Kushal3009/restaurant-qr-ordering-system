import { newId } from "../ids";
import { useState } from "react";
import type { FormEvent } from "react";
import { Check, ImagePlus, Utensils } from "lucide-react";
import { api, body } from "../api";
import type { Category, Dish } from "../menu.types";
import { DishPhotos } from "./DishPhotos";
import type { DishImage } from "./DishPhotos";
import { ErrorBox, Modal, Success } from "./ui";

export function DishEditor({
  dish,
  persistedId,
  categories,
  initialTab = "details",
  onSaved,
  onPhotosChanged,
  onClose,
}: {
  dish: Dish | null;
  persistedId?: string;
  categories: Category[];
  initialTab?: "details" | "photos";
  onSaved: (dish: Dish, category: Category, previousItemId?: string) => void;
  onPhotosChanged: (id: string, photos: DishImage[]) => void;
  onClose: () => void;
}) {
  const initial = {
    name: dish?.name || "",
    description: dish?.description || "",
    categoryId: dish?.categoryId || categories[0]?.id || "",
    price: dish ? (dish.price / 100).toFixed(2) : "",
    dietary: dish?.dietary || "UNSPECIFIED",
    available: dish?.available ?? true,
  };
  const [form, setForm] = useState(initial);
  const [baseline, setBaseline] = useState(initial);
  const [id] = useState(persistedId || dish?.id || newId());
  const [stored, setStored] = useState<Dish | null>(
    persistedId && dish ? { ...dish, id: persistedId } : null,
  );
  const [tab, setTab] = useState(initialTab);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  function close() {
    if (saving || photoBusy) {
      setError("Please wait for the current save or photo upload to finish.");
      return;
    }
    if (
      JSON.stringify(form) === JSON.stringify(baseline) ||
      window.confirm(
        "Discard the unsaved dish details? Photo changes have already been saved.",
      )
    )
      onClose();
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const category = categories.find(
      (category) => category.id === form.categoryId,
    );
    const price = Math.round(Number(form.price) * 100);
    if (!form.name.trim() || !category) {
      setError("Enter a dish name and choose a category.");
      return;
    }
    if (!Number.isSafeInteger(price) || price < 0 || price > 99_999_999) {
      setError("Enter a price between ₹0 and ₹999,999.99.");
      return;
    }
    setSaving(true);
    try {
      const data = {
        name: form.name.trim(),
        description: form.description.trim(),
        category,
        price,
        dietary: form.dietary,
        available: form.available,
      };
      const result = await api<{ item: Dish; category: Category }>(
        stored ? `/admin/menu/items/${id}` : "/admin/menu/items",
        {
          method: stored ? "PUT" : "POST",
          body: body(stored ? data : { ...data, id }),
        },
      );
      const savedDish = { ...result.item, images: stored?.images || [] };
      const savedForm = {
        ...form,
        name: result.item.name,
        description: result.item.description,
        categoryId: result.item.categoryId,
        price: (result.item.price / 100).toFixed(2),
      };
      setStored(savedDish);
      setForm(savedForm);
      setBaseline(savedForm);
      onSaved(savedDish, result.category, dish?.id);
      setSuccess("Dish saved to the database. Add photos below.");
      setTab("photos");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal drawer title={dish ? "Edit dish" : "Add a dish"} onClose={close}>
      <div
        className="editor-tabs"
        role="group"
        aria-label="Dish editor sections"
      >
        <button
          type="button"
          aria-pressed={tab === "details"}
          onClick={() => setTab("details")}
        >
          <Utensils size={18} />
          Details
        </button>
        <button
          type="button"
          aria-pressed={tab === "photos"}
          onClick={() => setTab("photos")}
        >
          <ImagePlus size={18} />
          Photos
        </button>
      </div>
      <ErrorBox message={error} />
      {success && <Success>{success}</Success>}
      <div hidden={tab !== "details"}>
        <p className="muted">
          Save dish details to the database so your photos stay linked to this
          dish.
        </p>
        <form onSubmit={submit}>
          <fieldset disabled={saving || photoBusy}>
            <label className="field">
              Dish name
              <input
                required
                maxLength={100}
                placeholder="e.g. Paneer tikka"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </label>
            <label className="field">
              Category
              <select
                required
                value={form.categoryId}
                onChange={(event) =>
                  setForm({ ...form, categoryId: event.target.value })
                }
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Price (₹)
              <input
                type="number"
                required
                min="0"
                max="999999.99"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                value={form.price}
                onChange={(event) =>
                  setForm({ ...form, price: event.target.value })
                }
              />
            </label>
            <label className="field">
              Description
              <textarea
                maxLength={500}
                rows={3}
                placeholder="Ingredients, portion size, or a short description"
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
              />
            </label>
            <label className="field">
              Food preference
              <select
                value={form.dietary}
                onChange={(event) =>
                  setForm({
                    ...form,
                    dietary: event.target.value as Dish["dietary"],
                  })
                }
              >
                <option value="UNSPECIFIED">Not specified</option>
                <option value="VEG">Vegetarian</option>
                <option value="NON_VEG">Non-vegetarian</option>
              </select>
            </label>
            <label className="permission-row">
              <span>Available</span>
              <input
                type="checkbox"
                checked={form.available}
                onChange={(event) =>
                  setForm({ ...form, available: event.target.checked })
                }
              />
            </label>
            <div className="form-actions">
              <button
                className="button secondary"
                type="button"
                onClick={close}
              >
                Close
              </button>
              <button className="button primary" disabled={saving || photoBusy}>
                <Check size={18} />
                {saving ? "Saving…" : "Save dish & add photos"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
      <div hidden={tab !== "photos"}>
        {stored ? (
          <DishPhotos
            itemId={stored.id}
            name={form.name}
            onBusy={setPhotoBusy}
            onChange={(photos) => {
              setStored((previous) =>
                previous ? { ...previous, images: photos } : previous,
              );
              onPhotosChanged(stored.id, photos);
            }}
          />
        ) : (
          <div className="photo-save-first">
            <ImagePlus size={36} />
            <h3>Save this dish first</h3>
            <p>
              Enter the dish details and save them, then add up to 10 photos.
            </p>
            <button
              className="button primary"
              onClick={() => setTab("details")}
            >
              Enter dish details
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
