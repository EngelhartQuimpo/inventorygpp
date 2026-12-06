import "server-only";

const uploadThingToken = process.env.UPLOADTHING_TOKEN?.trim() ?? "";

export const isUploadThingConfigured =
  uploadThingToken.length > 0 && !uploadThingToken.startsWith("your-");
