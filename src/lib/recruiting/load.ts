import { notFound } from "next/navigation";

import { BusinessError } from "@/lib/recruiting/errors";

export function captureLoadError(error: unknown) {
  if (error instanceof BusinessError && error.code === "not_found") {
    notFound();
  }
  return error;
}
