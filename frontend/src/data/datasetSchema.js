export const DATASET_COLUMNS = [
  { name: "order_id",     type: "STRING",  desc: "Unique identifier per order" },
  { name: "date",         type: "DATE",    desc: "Order date (YYYY-MM-DD)" },
  { name: "region",       type: "STRING",  desc: "Sales region: North/South/East/West" },
  { name: "category",     type: "STRING",  desc: "Product category" },
  { name: "product_name", type: "STRING",  desc: "Name of the product" },
  { name: "unit_price",   type: "FLOAT",   desc: "Selling price per unit (₹)" },
  { name: "quantity",     type: "INTEGER", desc: "Units sold" },
  { name: "revenue",      type: "FLOAT",   desc: "unit_price × quantity" },
  { name: "cogs",         type: "FLOAT",   desc: "Cost of goods sold" },
  { name: "profit",       type: "FLOAT",   desc: "revenue − cogs" },
];

export const METRIC_DEFS = [
  { name: "Revenue",       formula: "Σ(unit_price × quantity)",       color: "#4F7EF8" },
  { name: "Profit",        formula: "Revenue − COGS",                  color: "#10B981" },
  { name: "Profit Margin", formula: "(Profit / Revenue) × 100",        color: "#F59E0B" },
  { name: "Growth Rate",   formula: "(Current − Prior) / Prior × 100", color: "#8B5CF6" },
];
