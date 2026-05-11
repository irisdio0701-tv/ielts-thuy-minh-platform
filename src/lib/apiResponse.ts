import type { ApiResponse } from "@/modules/shared/types";
export function ok<T>(data: T): ApiResponse<T> { return { ok: true, data, error: null }; }
export function fail(code: string, message: string): ApiResponse<never> { return { ok: false, data: null, error: { code, message } }; }
