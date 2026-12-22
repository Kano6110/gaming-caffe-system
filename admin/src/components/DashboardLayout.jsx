import React from "react";
import { C } from "../theme";
import Sidebar from "./Sidebar";

export default function DashboardLayout({ page, children, ...sidebarProps }) {
  return (
    <div className="flex h-full" style={{ background: C.bg, color: C.text }}>
      <Sidebar page={page} {...sidebarProps} />
      <main key={page} className="min-w-0 flex-1 overflow-y-auto px-8 py-7 [overflow-wrap:anywhere]">
        {children}
      </main>
    </div>
  );
}
