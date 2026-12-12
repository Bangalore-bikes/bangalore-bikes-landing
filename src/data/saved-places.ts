import savedPlacesData from "../data/saved-places.json";
import {
  publishedSavedPlaces,
  savedPlacesArchiveSchema,
} from "../lib/savedPlaces.ts";
import { destinationArchive } from "./wiki.ts";

export const savedPlaces = savedPlacesArchiveSchema.parse(savedPlacesData);

export const savedPlacePages = publishedSavedPlaces(
  savedPlaces.places,
  destinationArchive.rows,
);
