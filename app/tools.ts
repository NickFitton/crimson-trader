import { IconRoute, IconBuildingStore, IconFlag } from "@tabler/icons-react";

export const tools = [
  {
    href: "/trade",
    name: "Trade routes",
    icon: IconRoute,
    description: "Compare prices across Pywel and plan a profitable wagon trip.",
    details: [
      "Trader and wagon master map",
      "Goods and local prices",
      "Routes by budget and travel time",
    ],
    action: "Open trade map",
  },
  {
    href: "/facilities",
    name: "Facilities",
    icon: IconBuildingStore,
    description: "Choose what to sell based on your facility’s unique bonus.",
    details: [
      "Four facility types",
      "Goods ranked by selling slot",
      "Customer response and pricing",
    ],
    action: "Find goods",
  },
  {
    href: "/dispatches",
    name: "Dispatches",
    icon: IconFlag,
    description: "Pick missions and find the supporting jobs that cover their costs.",
    details: ["Mission and skill search", "Resource forecast", "Recommended dispatch order"],
    action: "Plan dispatches",
  },
];
