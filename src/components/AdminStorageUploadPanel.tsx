"use client";

import { useState } from "react";
import type { StorageFileCategory } from "@/lib/storage";

type UploadState =
  | { status: "idle"; message: string }
  | { status: "uploading"; message: string }
  | { status: "success"; message: string; objectKey: string; deliveryUrl?: string }
  | { status: "error"; message: string };

type AdminStorageUploadPanelProps = {
  category: StorageFileCategory;
  label: string;
  accept: string;
  questionId?: string;
  version?: number | string;
};

export function AdminStorageUploadPanel({
  category,
  label,
  accept,
  questionId,
  version,
}: AdminStorageUploadPanelProps) {
  const [state, setState] = useState<UploadState>({
    status: "idle",
    message: "Choose a file to request a secure upload URL.",
  });

  async function upload(file: File) {
    setState({ status: "uploading", message: "Requesting secure upload URL..." });

    const signedResponse = await fetch("/api/admin/storage/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        filename: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        questionId,
        version,
        access: category === "student_recording" ? "private" : "public",
      }),
    });

    const signed = await signedResponse.json();
    if (!signedResponse.ok) {
      throw new Error(signed.error || "Unable to create signed upload URL.");
    }

    setState({ status: "uploading", message: "Uploading file to object storage..." });

    const uploadResponse = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Storage upload failed with status ${uploadResponse.status}.`);
    }

    setState({
      status: "success",
      message: "Upload completed. Save this object key on the relevant content item.",
      objectKey: signed.objectKey,
      deliveryUrl: signed.deliveryUrl,
    });
  }

  return (
    <div className="storage-upload-panel">
      <label className="friendly-field">
        <span>{label}</span>
        <input
          type="file"
          accept={accept}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            upload(file).catch((error) => {
              setState({
                status: "error",
                message: error instanceof Error ? error.message : "Upload failed.",
              });
            });
          }}
        />
      </label>

      <p>{state.message}</p>
      {state.status === "success" ? (
        <div className="soft-callout">
          <p>
            <strong>Object key:</strong> {state.objectKey}
          </p>
          {state.deliveryUrl ? (
            <p>
              <strong>Delivery URL:</strong> {state.deliveryUrl}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
