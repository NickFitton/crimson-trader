"use client";

import dynamic from "next/dynamic";

// Initialize the planner once, with this browser's saved quotes and wagon settings.
export default dynamic(() => import("./TraderApp"), { ssr: false });
