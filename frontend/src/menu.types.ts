import type { DishImage } from "./components/DishPhotos";
export type Category = { id: string; name: string };
export type Dish = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  price: number;
  dietary: "VEG" | "NON_VEG" | "UNSPECIFIED";
  available: boolean;
  isSample?: boolean;
  images?: DishImage[];
};
