import type { FastifyPluginAsync } from "fastify";
import { itemListQuerySchema } from "../../contracts/item.dto.js";
import { getItemByExternalKey, listItems } from "./items.service.js";

export const itemsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/api/v1/items", async (request) => {
    const query = itemListQuerySchema.parse(request.query);
    return listItems(query);
  });

  app.get<{ Params: { externalKey: string } }>(
    "/api/v1/items/:externalKey",
    async (request) => getItemByExternalKey(request.params.externalKey),
  );
};
