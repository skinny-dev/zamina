import { addressOf, neshanRoute, pointParams } from "@/lib/neshan";

export const GET = (request: Request) =>
  neshanRoute(request, async (params) => ({ address: await addressOf(pointParams.parse(Object.fromEntries(params))) }));
