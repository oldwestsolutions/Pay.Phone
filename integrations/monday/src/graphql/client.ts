import { complexityBudget } from "../lib/complexity-budget.js";
import { demoMode } from "../lib/config.js";
import { childLogger } from "../lib/logger.js";

const log = childLogger("graphql");
const MONDAY_API = "https://api.monday.com/v2";

export interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
  account_id?: number;
  complexity?: number;
}

export class MondayGraphQLClient {
  private token: string;

  constructor(token?: string) {
    this.token = token ?? process.env.MONDAY_API_TOKEN ?? "";
  }

  async query<T>(query: string, variables?: Record<string, unknown>, estimatedComplexity = 1000): Promise<T> {
    if (demoMode()) {
      log.debug({ query: query.slice(0, 80) }, "Demo mode GraphQL");
      return {} as T;
    }

    complexityBudget.spend(estimatedComplexity);

    const res = await fetch(MONDAY_API, {
      method: "POST",
      headers: {
        Authorization: this.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
    });

    const body = (await res.json()) as GraphQLResponse<T>;
    if (body.complexity) complexityBudget.spend(Math.max(0, body.complexity - estimatedComplexity));

    if (body.errors?.length) {
      log.error({ errors: body.errors }, "GraphQL errors");
      throw new Error(body.errors[0].message);
    }

    return body.data as T;
  }

  async getBoardColumns(boardId: string) {
    const query = `query ($boardId: [ID!]) {
      boards(ids: $boardId) {
        id name
        columns { id title type }
      }
    }`;
    const data = await this.query<{ boards: { id: string; name: string; columns: { id: string; title: string; type: string }[] }[] }>(
      query, { boardId: [boardId] }, 500
    );
    return data.boards?.[0] ?? null;
  }

  async createItem(boardId: string, groupId: string, itemName: string, columnValues: Record<string, string>) {
    const query = `mutation ($boardId: ID!, $groupId: String!, $itemName: String!, $columnValues: JSON!) {
      create_item(board_id: $boardId, group_id: $groupId, item_name: $itemName, column_values: $columnValues) {
        id name
      }
    }`;
    return this.query(query, { boardId, groupId, itemName: itemName, columnValues: JSON.stringify(columnValues) }, 10000);
  }

  async changeColumnValue(boardId: string, itemId: string, columnId: string, value: string) {
    const query = `mutation ($boardId: ID!, $itemId: ID!, $columnId: String!, $value: JSON!) {
      change_column_value(board_id: $boardId, item_id: $itemId, column_id: $columnId, value: $value) {
        id
      }
    }`;
    return this.query(query, { boardId, itemId, columnId, value }, 5000);
  }
}

export function createMondayClient(token?: string) {
  return new MondayGraphQLClient(token);
}

export function buildChangeColumnMutation(boardId: string, itemId: string, columnId: string, value: string) {
  return {
    query: `mutation { change_column_value(board_id: ${boardId}, item_id: ${itemId}, column_id: "${columnId}", value: ${value}) { id } }`,
    estimatedComplexity: 5000,
  };
}
