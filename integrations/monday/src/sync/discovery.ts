import { createMondayClient } from "../graphql/client.js";
import { loadBoardMapping } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";
import type { BoardMappingConfig } from "../lib/types.js";

const log = childLogger("discovery");

export async function discoverBoardMapping(boardId: string, orgKey = "default"): Promise<Partial<BoardMappingConfig["organizations"][string]>> {
  const client = createMondayClient();
  const board = await client.getBoardColumns(boardId);
  if (!board) throw new Error(`Board ${boardId} not found`);

  const hints = loadBoardMapping().discovery.column_name_hints;
  const columns: BoardMappingConfig["organizations"][string]["columns"] = {};

  for (const [ppField, nameHints] of Object.entries(hints)) {
    const match = board.columns.find((c) =>
      nameHints.some((hint) => c.title.toLowerCase() === hint.toLowerCase())
    );
    if (match) {
      columns[ppField] = { id: match.id, type: mapMondayType(match.type) };
      log.info({ ppField, columnId: match.id, title: match.title }, "Column discovered");
    }
  }

  return {
    board_id: boardId,
    group_id: "topics",
    columns,
    dial_queue: { ready_status_label: "Ready to Call", trigger_column_id: columns.call_disposition?.id ?? "" },
  };
}

function mapMondayType(mondayType: string): import("../lib/types.js").MondayColumnType {
  const map: Record<string, import("../lib/types.js").MondayColumnType> = {
    text: "text", numbers: "numbers", status: "status", date: "date",
    dropdown: "dropdown", tags: "tags", checkbox: "checkbox",
    email: "email", phone: "phone", link: "link", long_text: "long_text",
  };
  return map[mondayType] ?? "text";
}

if (import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, "/") ?? "")) {
  const boardId = process.argv[2];
  if (!boardId) { console.error("Usage: npm run cli:discover -- <board_id>"); process.exit(1); }
  discoverBoardMapping(boardId).then((r) => console.log(JSON.stringify(r, null, 2)));
}
