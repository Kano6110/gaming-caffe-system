import React from "react";
import { Home, Gamepad2, User, Settings } from "lucide-react";
import { C } from "../theme";

export default function BottomNav({ active, onNavigate }) {
  const items = [
    { id: "home", label: "Home", icon: Home },
    { id: "games", label: "Games", icon: Gamepad2 },
    { id: "profile", label: "Profile", icon: User },
    { id: "settings", label: "Settings", icon: Settings },
  ];
  return (
    <div className="flex items-center justify-around border-t px-4 py-3" style={{ borderColor: C.border, background: C.panel }}>
      {items.map(({ id, label, icon: Icon }) => {
        const isActive = active === id;
        return (
          <button
            key={id}
            onClick={() => onNavigate(id)}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium"
            style={{ color: isActive ? C.lime : C.sub }}
          >
            <Icon size={16} />
            {label}
          </button>
        );
      })}
    </div>
  );
}