import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/client.js";
import { NotFoundError } from "../../lib/errors.js";
import { buildPageMeta, toSkipTake } from "../../lib/pagination.js";
import type { ItemListQuery } from "../../contracts/item.dto.js";
import { toPublicItem } from "../../services/scrub-or-map.js";

export async function listItems(query: ItemListQuery) {
  const where: Prisma.ItemWhereInput = {};
  if (query.status) {
    where.status = query.status;
  }

  const { skip, take } = toSkipTake(query.page, query.pageSize);
  const orderBy: Prisma.ItemOrderByWithRelationInput = {
    [query.sort]: query.order,
  };

  const [total, rows] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.findMany({ where, skip, take, orderBy }),
  ]);

  return {
    data: rows.map(toPublicItem),
    meta: buildPageMeta(total, query.page, query.pageSize),
  };
}

export async function getItemByExternalKey(externalKey: string) {
  const item = await prisma.item.findUnique({ where: { externalKey } });
  if (!item) throw new NotFoundError(`Item not found: ${externalKey}`);
  return toPublicItem(item);
}
