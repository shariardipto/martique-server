import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError, notFound } from "../lib/api-error.js";

export const unknownRoute: RequestHandler = () => {
  throw notFound("Endpoint");
};

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
    const message = Object.values(fields)[0] ?? "Please check the form.";
    return res.status(422).json({ error: { code: "INVALID_INPUT", message, fields } });
  }
  if (error instanceof ApiError) {
    const { status, code, message, fields } = error;
    return res.status(status).json({ error: { code, message, fields } });
  }
  // Broken JSON or an oversized body, reported by Express itself.
  if (typeof error?.status === "number" && error.status < 500) {
    return res.status(error.status).json({ error: { code: "BAD_REQUEST", message: "The request could not be read." } });
  }

  console.error(`${req.method} ${req.path} failed:`, error);
  return res
    .status(500)
    .json({ error: { code: "SERVER_ERROR", message: "Something went wrong on our side. Please try again." } });
};
