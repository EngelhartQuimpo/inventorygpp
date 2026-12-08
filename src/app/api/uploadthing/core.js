import { createUploadthing } from "uploadthing/next";
import { hexclaveServerApp } from "../../../lib/auth/server";

const upload = createUploadthing();

export const fileRouter = {
  productImage: upload({ image: { maxFileSize: "4MB", maxFileCount: 1 } })
    .middleware(async ({ req }) => {
      if (!hexclaveServerApp) throw new Error("Authentication is not configured.");
      const user = await hexclaveServerApp.getUser({ tokenStore: req, or: "throw" });
      if (user.serverMetadata?.status === "inactive") throw new Error("This account is inactive.");
      if (!["admin", "manager"].includes(user.serverMetadata?.role)) throw new Error("Manager access is required to upload product images.");
      return { uploadedBy: user.id };
    })
    .onUploadComplete(({ metadata, file }) => ({ uploadedBy: metadata.uploadedBy, url: file.ufsUrl })),
};