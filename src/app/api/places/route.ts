import { z } from "zod";
import { neshanRoute, pointParams, searchPlaces } from "@/lib/neshan";

const term = z.string().trim().min(2).max(100);

export const GET = (request: Request) =>
  neshanRoute(request, async (params) => ({
    places: await searchPlaces(term.parse(params.get("term")), pointParams.parse(Object.fromEntries(params))),
  }));
