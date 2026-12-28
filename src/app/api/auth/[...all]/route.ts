import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";

export const GET = (r: Request) => toNextJsHandler(getAuth()).GET(r);
export const POST = (r: Request) => toNextJsHandler(getAuth()).POST(r);
