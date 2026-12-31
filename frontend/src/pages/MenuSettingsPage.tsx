import { newId } from "../ids";
import { useEffect, useState } from "react";
import {
  Check,
  ChefHat,
  FolderPlus,
  Leaf,
  Pencil,
  Plus,
  Save,
  RefreshCw,
  Search,
  Trash2,
  Utensils,
  Camera,
} from "lucide-react";
import { useAuth } from "../auth";
import { api } from "../api";
import { DishEditor } from "../components/DishEditor";
import { DishPhoto, PhotoGallery } from "../components/DishPhotos";
import type { DishImage } from "../components/DishPhotos";
import type { Category, Dish } from "../menu.types";
import { Empty, ErrorBox, Modal, PageTitle, Success } from "../components/ui";

type MenuDraft = {
  version: 1;
  categories: Category[];
  dishes: Dish[];
  excludedCategoryIds?: string[];
  excludedItemIds?: string[];
};
const emptyDraft = (): MenuDraft => ({
  version: 1,
  categories: [],
  dishes: [],
});
function withDatabaseCategories(
  draft: MenuDraft,
  defaults: Category[],
): MenuDraft {
  const categories = [...draft.categories];
  const ids = new Set(categories.map((category) => category.id));
  const names = new Set(
    categories.map((category) => category.name.trim().toLowerCase()),
  );
  for (const category of defaults) {
    if (categories.length >= 100) break;
    if (draft.excludedCategoryIds?.includes(category.id)) continue;
    if (ids.has(category.id) || names.has(category.name.trim().toLowerCase()))
      continue;
    categories.push({ ...category });
    ids.add(category.id);
    names.add(category.name.trim().toLowerCase());
  }
  return { ...draft, categories };
}
function withDatabaseMenu(
  draft: MenuDraft,
  categories: Category[],
  items: Dish[],
): MenuDraft {
  const merged = withDatabaseCategories(draft, categories);
  const dishes = merged.dishes.map((dish) => {
    const source = items.find(
      (item) =>
        item.id === dish.id ||
        (item.categoryId === dish.categoryId &&
          item.name.trim().toLowerCase() === dish.name.trim().toLowerCase()),
    );
    return source ? { ...dish, images: source.images || [] } : dish;
  });
  const ids = new Set(dishes.map((dish) => dish.id));
  const names = new Set(
    dishes.map(
      (dish) => `${dish.categoryId}:${dish.name.trim().toLowerCase()}`,
    ),
  );
  for (const item of items) {
    if (dishes.length >= 500) break;
    if (draft.excludedItemIds?.includes(item.id) || ids.has(item.id)) continue;
    const sourceCategory = categories.find(
      (category) => category.id === item.categoryId,
    );
    const category = merged.categories.find(
      (category) =>
        category.id === item.categoryId ||
        (sourceCategory &&
          category.name.trim().toLowerCase() ===
            sourceCategory.name.trim().toLowerCase()),
    );
    if (!category) continue;
    const nameKey = `${category.id}:${item.name.trim().toLowerCase()}`;
    if (names.has(nameKey)) continue;
    dishes.push({ ...item, categoryId: category.id });
    ids.add(item.id);
    names.add(nameKey);
  }
  return { ...merged, dishes };
}
function validDraft(value: unknown): value is MenuDraft {
  if (!value || typeof value !== "object") return false;
  const data = value as MenuDraft;
  if (
    data.version !== 1 ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.dishes) ||
    data.categories.length > 100 ||
    data.dishes.length > 500
  )
    return false;
  if (
    data.excludedCategoryIds !== undefined &&
    (!Array.isArray(data.excludedCategoryIds) ||
      data.excludedCategoryIds.length > 100 ||
      data.excludedCategoryIds.some((id) => typeof id !== "string"))
  )
    return false;
  if (
    data.excludedItemIds !== undefined &&
    (!Array.isArray(data.excludedItemIds) ||
      data.excludedItemIds.length > 500 ||
      data.excludedItemIds.some((id) => typeof id !== "string"))
  )
    return false;
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const category of data.categories) {
    if (
      !category ||
      typeof category.id !== "string" ||
      typeof category.name !== "string" ||
      !category.name.trim() ||
      category.name.length > 60 ||
      ids.has(category.id) ||
      names.has(category.name.trim().toLowerCase())
    )
      return false;
    ids.add(category.id);
    names.add(category.name.trim().toLowerCase());
  }
  const dishIds = new Set<string>();
  return data.dishes.every((dish) => {
    if (
      !dish ||
      typeof dish.id !== "string" ||
      dishIds.has(dish.id) ||
      typeof dish.name !== "string" ||
      !dish.name.trim() ||
      dish.name.length > 100 ||
      typeof dish.description !== "string" ||
      dish.description.length > 500 ||
      !ids.has(dish.categoryId) ||
      !Number.isSafeInteger(dish.price) ||
      dish.price < 0 ||
      dish.price > 99_999_999 ||
      !["VEG", "NON_VEG", "UNSPECIFIED"].includes(dish.dietary) ||
      typeof dish.available !== "boolean"
    )
      return false;
    dishIds.add(dish.id);
    return true;
  });
}
function readDraft(key: string) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { draft: emptyDraft(), error: "" };
    const draft: unknown = JSON.parse(raw);
    if (!validDraft(draft)) throw new Error();
    return {
      draft: {
        ...draft,
        dishes: draft.dishes.map((dish) => ({ ...dish, images: [] })),
      },
      error: "",
    };
  } catch {
    return {
      draft: emptyDraft(),
      error:
        "The browser draft couldn’t be loaded. Saving a new draft will replace any previous browser draft for this account.",
    };
  }
}
function CategoryEditor({
  draft,
  defaultCategories,
  onSave,
  onClose,
}: {
  draft: MenuDraft;
  defaultCategories: Category[];
  onSave: (categories: Category[]) => void;
  onClose: () => void;
}) {
  const [categories, setCategories] = useState(draft.categories);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const missingDefaults = defaultCategories.filter(
    (defaultCategory) =>
      !categories.some(
        (category) =>
          category.name.trim().toLowerCase() ===
          defaultCategory.name.toLowerCase(),
      ),
  );
  function addDefaults() {
    const ids = new Set(categories.map((category) => category.id));
    const additions = missingDefaults
      .slice(0, Math.max(0, 100 - categories.length))
      .map((category) => {
        const id = ids.has(category.id) ? newId() : category.id;
        ids.add(id);
        return { ...category, id };
      });
    setCategories([...categories, ...additions]);
    setError("");
  }
  const dirty =
    JSON.stringify(categories) !== JSON.stringify(draft.categories) || !!name;
  const close = () => {
    if (!dirty || window.confirm("Discard the category changes?")) onClose();
  };
  function add() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a category name first.");
      return;
    }
    if (
      categories.some(
        (category) =>
          category.name.trim().toLowerCase() === trimmed.toLowerCase(),
      )
    ) {
      setError("A category with that name already exists.");
      return;
    }
    setCategories([...categories, { id: newId(), name: trimmed }]);
    setName("");
    setError("");
  }
  return (
    <Modal title="Menu categories" onClose={close}>
      <p className="muted">Group dishes so your team can find them quickly.</p>
      <div className="notice info">
        <FolderPlus size={20} />
        <div>
          <p>
            Add common restaurant categories without replacing your existing
            categories or dishes.
          </p>
          <button
            className="button secondary"
            type="button"
            disabled={!missingDefaults.length || categories.length >= 100}
            onClick={addDefaults}
          >
            <Plus size={18} />
            Add default categories
          </button>
        </div>
      </div>
      <ErrorBox message={error} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const names = categories.map((category) =>
            category.name.trim().toLowerCase(),
          );
          if (
            names.some((name) => !name) ||
            new Set(names).size !== names.length
          ) {
            setError("Give each category a unique, non-empty name.");
            return;
          }
          if (name.trim()) {
            setError(
              "Click Add category to include the new name, or clear it before saving.",
            );
            return;
          }
          onSave(
            categories.map((category) => ({
              ...category,
              name: category.name.trim(),
            })),
          );
        }}
      >
        <div className="category-editor-list">
          {categories.map((category, index) => {
            const count = draft.dishes.filter(
              (dish) => dish.categoryId === category.id,
            ).length;
            return (
              <div key={category.id}>
                <label className="field">
                  Category {index + 1}
                  <input
                    required
                    maxLength={60}
                    value={category.name}
                    onChange={(event) =>
                      setCategories(
                        categories.map((item) =>
                          item.id === category.id
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                  <small>
                    {count} {count === 1 ? "dish" : "dishes"}
                    {count > 0
                      ? " · Move these dishes before removing this category."
                      : ""}
                  </small>
                </label>
                <button
                  className="icon-button"
                  type="button"
                  disabled={count > 0}
                  aria-label={`Remove category ${category.name}`}
                  onClick={() =>
                    setCategories(
                      categories.filter((item) => item.id !== category.id),
                    )
                  }
                >
                  <Trash2 size={18} />
                </button>
              </div>
            );
          })}
        </div>
        <label className="field">
          New category name
          <input
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Desserts"
          />
        </label>
        <button
          className="button secondary"
          type="button"
          disabled={categories.length >= 100}
          onClick={add}
        >
          <Plus size={18} />
          Add category
        </button>
        <div className="form-actions">
          <button className="button secondary" type="button" onClick={close}>
            Cancel
          </button>
          <button className="button primary">
            <Check size={18} />
            Use these categories
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function MenuSettingsPage({ active }: { active: boolean }) {
  const { staff } = useAuth();
  const key = `restaurant.menu-draft.v1.${staff!.id}`;
  const [initial] = useState(() => readDraft(key));
  const [databaseCategories, setDatabaseCategories] = useState<Category[]>([]);
  const [databaseItems, setDatabaseItems] = useState<Dish[]>([]);
  const [categoryError, setCategoryError] = useState("");
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoryVersion, setCategoryVersion] = useState(0);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setCategoryLoading(true);
    setCategoryError("");
    void Promise.all([
      api<{ categories: Category[] }>("/admin/menu/categories", {
        signal: controller.signal,
      }),
      api<{ items: Dish[] }>("/admin/menu/items", {
        signal: controller.signal,
      }),
    ])
      .then(([categoryResult, itemResult]) => {
        if (controller.signal.aborted) return;
        setDatabaseCategories(categoryResult.categories);
        setDatabaseItems(itemResult.items);
        setDraft((previous) =>
          withDatabaseMenu(
            previous,
            categoryResult.categories,
            itemResult.items,
          ),
        );
        setSaved((previous) =>
          withDatabaseMenu(
            previous,
            categoryResult.categories,
            itemResult.items,
          ),
        );
      })
      .catch((error) => {
        if (!controller.signal.aborted) setCategoryError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCategoryLoading(false);
      });
    return () => controller.abort();
  }, [active, categoryVersion]);

  const [draft, setDraft] = useState(initial.draft);
  const [saved, setSaved] = useState(initial.draft);
  const [error, setError] = useState(initial.error);
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState("");
  const [editor, setEditor] = useState<Dish | "new" | null>(null);
  const [editorTab, setEditorTab] = useState<"details" | "photos">("details");
  const [galleryDish, setGalleryDish] = useState<Dish | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function update(next: MenuDraft) {
    setDraft(next);
    setSuccess("");
  }
  function photosChanged(id: string, photos: DishImage[]) {
    const alias = editor && editor !== "new" ? editor.id : undefined;
    const replace = (previous: MenuDraft) => ({
      ...previous,
      dishes: previous.dishes.map((dish) =>
        dish.id === id || dish.id === alias
          ? { ...dish, images: photos }
          : dish,
      ),
    });
    setDraft(replace);
    setSaved(replace);
    setDatabaseItems((previous) =>
      previous.map((dish) =>
        dish.id === id ? { ...dish, images: photos } : dish,
      ),
    );
  }
  function dishSaved(item: Dish, category: Category, previousItemId?: string) {
    const apply = (previous: MenuDraft): MenuDraft => {
      const alias = previous.categories.find(
        (candidate) =>
          candidate.id !== category.id &&
          candidate.name.trim().toLowerCase() === category.name.toLowerCase(),
      );
      const categories = previous.categories.filter(
        (candidate) => candidate.id !== alias?.id,
      );
      if (!categories.some((candidate) => candidate.id === category.id))
        categories.push(category);
      const dishes = previous.dishes
        .filter((dish) => dish.id !== item.id && dish.id !== previousItemId)
        .map((dish) =>
          alias && dish.categoryId === alias.id
            ? { ...dish, categoryId: category.id }
            : dish,
        );
      dishes.push(item);
      return {
        ...previous,
        categories,
        dishes,
        excludedItemIds: previous.excludedItemIds?.filter(
          (id) => id !== item.id,
        ),
      };
    };
    setDraft(apply);
    setSaved(apply);
    setDatabaseItems((previous) => [
      ...previous.filter((dish) => dish.id !== item.id),
      item,
    ]);
    setDatabaseCategories((previous) =>
      previous.some((candidate) => candidate.id === category.id)
        ? previous
        : [...previous, category],
    );
  }
  function save() {
    if (!validDraft(draft)) {
      setError("Check your dish details and category names before saving.");
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(draft));
      setSaved(draft);
      setError("");
      setSuccess(
        "Draft saved in this browser. It has not been published to the restaurant menu.",
      );
    } catch {
      setError(
        "The browser couldn’t save this draft. Your edits are still on this screen. Check browser storage settings and try again before leaving.",
      );
    }
  }
  const dishes = draft.dishes.filter(
    (dish) =>
      (!category || dish.categoryId === category) &&
      (!availability || dish.available === (availability === "available")) &&
      `${dish.name} ${dish.description}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <PageTitle
        eyebrow="YOUR RESTAURANT MENU"
        title="Menu settings"
        description="Organize dishes, prices, and availability in one place."
        action={
          <div className="menu-heading-actions">
            <button
              className="button secondary"
              onClick={() => setCategoriesOpen(true)}
            >
              <FolderPlus size={18} />
              Categories
            </button>
            <button
              className="button primary"
              disabled={!draft.categories.length || draft.dishes.length >= 500}
              onClick={() => {
                setEditorTab("details");
                setEditor("new");
              }}
            >
              <Plus size={18} />
              Add dish
            </button>
          </div>
        }
      />
      <div className="notice info">
        <ChefHat size={21} />
        <span>
          <strong>Database menu, browser draft.</strong> Categories and sample
          dishes load from the database. Review the sample prices before use.
          Dish details saved with “Save dish” and all photos are permanent.
          Availability toggles and category draft edits stay on this browser for
          your account; they aren’t shared with staff, customers, or other
          devices. Live menu publishing will be available after the menu backend
          is connected.
        </span>
      </div>
      <ErrorBox message={error} />
      <ErrorBox message={categoryError} />
      {success && <Success>{success}</Success>}
      <div className="menu-summary">
        <span>
          <strong>{draft.dishes.length}</strong> dishes
        </span>
        <span>
          <strong>{draft.categories.length}</strong> categories
        </span>
        <span>
          <strong>
            {draft.dishes.filter((dish) => dish.available).length}
          </strong>{" "}
          available in draft
        </span>
      </div>
      <section className="panel menu-settings-panel">
        <div className="panel-header">
          <div>
            <h2>Menu draft</h2>
            <p>All prices are in Indian rupees (₹).</p>
          </div>
          <button
            className="button quiet"
            disabled={categoryLoading}
            onClick={() => setCategoryVersion((version) => version + 1)}
          >
            <RefreshCw size={17} />
            {categoryLoading ? "Loading menu…" : "Reload menu"}
          </button>
          <span className="tag">
            {dirty ? "UNSAVED CHANGES" : "BROWSER DRAFT"}
          </span>
        </div>
        <div
          className="menu-category-filters"
          role="group"
          aria-label="Menu categories"
        >
          <button
            type="button"
            className="button secondary"
            aria-pressed={!category}
            onClick={() => setCategory("")}
          >
            All dishes
          </button>
          {draft.categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className="button secondary"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div className="menu-tools">
          <label className="search-field">
            <Search size={19} />
            <input
              aria-label="Search dishes"
              placeholder="Find a dish…"
              value={query}
              maxLength={100}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="field">
            Category
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {draft.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Availability
            <select
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
            >
              <option value="">All dishes</option>
              <option value="available">Available</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
        </div>
        {!dishes.length ? (
          <Empty
            title={
              draft.dishes.length
                ? "No matching dishes"
                : "Your menu starts here"
            }
          >
            {draft.dishes.length
              ? "Try another search, category, or availability filter."
              : draft.categories.length
                ? "Use Add dish to create your first dish. Nothing is published while you prepare your draft."
                : "Open Categories to add a category, then start adding dishes."}
          </Empty>
        ) : (
          <div className="menu-dish-grid">
            {dishes.map((dish) => (
              <article className="menu-dish-card" key={dish.id}>
                {dish.images?.length ? (
                  <button
                    className="menu-cover"
                    aria-label={`View photos of ${dish.name}`}
                    onClick={() => setGalleryDish(dish)}
                  >
                    <DishPhoto
                      image={
                        dish.images.find((image) => image.isCover) ||
                        dish.images[0]
                      }
                      alt={dish.name}
                    />
                    <span>
                      {dish.images.length} photo
                      {dish.images.length === 1 ? "" : "s"}
                    </span>
                  </button>
                ) : null}
                <div className="menu-dish-top">
                  <span className="menu-dish-icon">
                    {dish.dietary === "VEG" ? (
                      <Leaf size={25} />
                    ) : (
                      <Utensils size={25} />
                    )}
                  </span>
                  <span
                    className={`status ${dish.available ? "active" : "disabled"}`}
                  >
                    <i />
                    {dish.available ? "Available" : "Unavailable"}
                  </span>
                </div>
                <span className="eyebrow">
                  {
                    draft.categories.find(
                      (category) => category.id === dish.categoryId,
                    )?.name
                  }
                </span>
                <h3>{dish.name}</h3>
                {dish.description && <p>{dish.description}</p>}
                <div className="menu-dish-price">
                  <strong>
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                    }).format(dish.price / 100)}
                  </strong>
                  <span>
                    {dish.dietary === "VEG"
                      ? "Vegetarian"
                      : dish.dietary === "NON_VEG"
                        ? "Non-vegetarian"
                        : "Food type not set"}
                  </span>
                </div>
                <label className="permission-row">
                  <span>Available in draft</span>
                  <input
                    aria-label={`${dish.name} available in draft`}
                    type="checkbox"
                    checked={dish.available}
                    onChange={(event) =>
                      update({
                        ...draft,
                        dishes: draft.dishes.map((item) =>
                          item.id === dish.id
                            ? { ...item, available: event.target.checked }
                            : item,
                        ),
                      })
                    }
                  />
                </label>
                <div className="menu-dish-actions">
                  <button
                    className="button secondary"
                    aria-label={`Edit ${dish.name}`}
                    onClick={() => {
                      setEditorTab("details");
                      setEditor(dish);
                    }}
                  >
                    <Pencil size={16} />
                    Edit dish
                  </button>
                  <button
                    className="button quiet"
                    aria-label={`Photos for ${dish.name}`}
                    onClick={() => {
                      setEditorTab("photos");
                      setEditor(dish);
                    }}
                  >
                    <Camera size={17} />
                    Photos
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Remove ${dish.name}`}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Remove ${dish.name} from this browser draft?`,
                        )
                      )
                        update({
                          ...draft,
                          dishes: draft.dishes.filter(
                            (item) => item.id !== dish.id,
                          ),
                          excludedItemIds: Array.from(
                            new Set([
                              ...(draft.excludedItemIds || []),
                              ...databaseItems
                                .filter(
                                  (item) =>
                                    item.id === dish.id ||
                                    (item.categoryId === dish.categoryId &&
                                      item.name.trim().toLowerCase() ===
                                        dish.name.trim().toLowerCase()),
                                )
                                .map((item) => item.id),
                            ]),
                          ),
                        });
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="sticky-actions menu-save-bar">
          <span>
            {dirty
              ? "Unsaved edits · Save before leaving"
              : "Saved drafts stay on this browser"}
          </span>
          <div>
            <button
              className="button secondary"
              disabled={!dirty}
              onClick={() => {
                if (window.confirm("Discard your unsaved menu changes?")) {
                  setDraft(saved);
                  setCategory("");
                  setSuccess("");
                }
              }}
            >
              Discard edits
            </button>
            <button className="button primary" onClick={save}>
              <Save size={18} />
              Save draft
            </button>
          </div>
        </div>
      </section>
      {editor && (
        <DishEditor
          dish={editor === "new" ? null : editor}
          categories={draft.categories}
          onClose={() => setEditor(null)}
          initialTab={editorTab}
          persistedId={
            editor !== "new"
              ? databaseItems.find(
                  (item) =>
                    item.id === editor.id ||
                    (item.categoryId === editor.categoryId &&
                      item.name.trim().toLowerCase() ===
                        editor.name.trim().toLowerCase()),
                )?.id
              : undefined
          }
          onSaved={dishSaved}
          onPhotosChanged={photosChanged}
        />
      )}
      {galleryDish?.images?.length ? (
        <PhotoGallery
          images={galleryDish.images}
          name={galleryDish.name}
          onClose={() => setGalleryDish(null)}
        />
      ) : null}
      {categoriesOpen && (
        <CategoryEditor
          draft={draft}
          defaultCategories={databaseCategories}
          onClose={() => setCategoriesOpen(false)}
          onSave={(categories) => {
            const included = new Set(categories.map((category) => category.id));
            const excludedCategoryIds = databaseCategories
              .filter((category) => !included.has(category.id))
              .map((category) => category.id);
            update({ ...draft, categories, excludedCategoryIds });
            setCategory("");
            setCategoriesOpen(false);
          }}
        />
      )}
    </>
  );
}
