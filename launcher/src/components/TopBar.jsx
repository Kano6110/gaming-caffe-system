import React from "react";
import { LogOut } from "lucide-react";
import { C } from "../theme";
import Logo from "./Logo";

export default function TopBar({ onLogout }) {
  return (
    <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: C.border }}>
      <Logo size={20} />
      <button onClick={onLogout} className="flex items-center gap-1.5 text-[13px] font-medium" style={{ color: C.red }}>
        <LogOut size={15} />
        Logout
      </button>
    </div>
  );
}