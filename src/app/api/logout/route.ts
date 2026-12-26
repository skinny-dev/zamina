import { route } from "@/lib/api";
import { signOut } from "@/lib/auth";

export const POST = (request: Request) => route(request, signOut);
