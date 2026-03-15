#!/usr/bin/env bun

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { EufyLifeClient } from "./api/client.ts";

const client = new EufyLifeClient();

const server = new McpServer({
  name: "eufylife-mcp",
  version: "1.0.0",
});

// ── Tools ───────────────────────────────────────────────────

server.tool(
  "login",
  "Authenticate with EufyLife cloud using email and password",
  { email: z.string(), password: z.string() },
  async ({ email, password }) => {
    try {
      const data = await client.login(email, password);
      const summary = {
        user_id: data.user_id,
        email: data.email,
        customers: data.customers.map((c) => ({
          id: c.id,
          name: c.name,
          member_type: c.member_type,
        })),
        devices: data.devices.map((d) => ({
          id: d.id,
          name: d.name,
          alias_name: d.alias_name,
          product_code: d.product.product_code,
        })),
      };
      return {
        content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Login failed: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      };
    }
  }
);

server.tool(
  "get_measurements",
  "Get the latest body composition measurements from your EufyLife smart scale",
  { customer_id: z.string().optional().describe("Filter by customer/family member ID") },
  async ({ customer_id }) => {
    try {
      client.ensureAuth();
      const measurements = await client.getMeasurements(customer_id);
      return {
        content: [
          { type: "text", text: JSON.stringify(measurements, null, 2) },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  }
);

server.tool(
  "get_measurement_history",
  "Get historical body composition measurements since a given date",
  {
    since: z
      .string()
      .optional()
      .describe("ISO 8601 date (e.g. 2024-01-01) — fetch measurements after this date"),
    customer_id: z
      .string()
      .optional()
      .describe("Filter by customer/family member ID"),
  },
  async ({ since, customer_id }) => {
    try {
      client.ensureAuth();
      let afterTimestamp: number | undefined;
      if (since) {
        const parsed = Date.parse(since);
        if (isNaN(parsed)) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: `Invalid date format: "${since}". Use ISO 8601 format (e.g. 2024-01-01).`,
              },
            ],
          };
        }
        afterTimestamp = Math.floor(parsed / 1000);
      }
      const measurements = await client.getMeasurementHistory(
        afterTimestamp,
        customer_id
      );
      return {
        content: [
          { type: "text", text: JSON.stringify(measurements, null, 2) },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  }
);

server.tool(
  "list_users",
  "List all customer/family member profiles associated with the EufyLife account",
  {},
  async () => {
    try {
      const users = client.getUsers();
      return {
        content: [{ type: "text", text: JSON.stringify(users, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  }
);

server.tool(
  "get_device_info",
  "List all EufyLife devices (smart scales) connected to the account",
  {},
  async () => {
    try {
      const devices = client.getDevices();
      const summary = devices.map((d) => ({
        id: d.id,
        name: d.name,
        alias_name: d.alias_name,
        product_code: d.product.product_code,
        product_name: d.product.name,
        category: d.product.category,
        ble_mac: d.bluetooth.ble_mac,
        scale_type: d.scale_type,
        unit_weight: d.setting.scale_setting.unit_weight,
        room: d.room_name,
      }));
      return {
        content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: err instanceof Error ? err.message : String(err),
          },
        ],
      };
    }
  }
);

// ── Resources ───────────────────────────────────────────────

server.resource("users", "eufylife://users", async (uri) => {
  try {
    const users = client.isAuthenticated() ? client.getUsers() : [];
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(users, null, 2),
        },
      ],
    };
  } catch {
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: "[]",
        },
      ],
    };
  }
});

server.resource(
  "measurements",
  new ResourceTemplate("eufylife://measurements/{customer_id}", {
    list: async () => {
      if (!client.isAuthenticated()) {
        return { resources: [] };
      }
      const ids = client.getCustomerIds();
      return {
        resources: ids.map((id) => ({
          uri: `eufylife://measurements/${id}`,
          name: `Measurements for ${id}`,
        })),
      };
    },
  }),
  async (uri, { customer_id }) => {
    try {
      client.ensureAuth();
      const cid = Array.isArray(customer_id) ? customer_id[0] : customer_id;
      const measurements = await client.getMeasurements(cid);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(measurements, null, 2),
          },
        ],
      };
    } catch {
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: "[]",
          },
        ],
      };
    }
  }
);

// ── Startup ─────────────────────────────────────────────────

async function main() {
  const email = process.env.EUFYLIFE_EMAIL;
  const password = process.env.EUFYLIFE_PASSWORD;

  if (email && password) {
    try {
      await client.login(email, password);
      console.error(
        `[eufylife-mcp] Auto-login successful (${client.getUsers().length} users, ${client.getDevices().length} devices)`
      );
    } catch (err) {
      console.error(
        `[eufylife-mcp] Auto-login failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[eufylife-mcp] Fatal error:", err);
  process.exit(1);
});
