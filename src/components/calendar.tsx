"use client";

import { addDays, dateNumber, indiaToday } from "@/lib/domain";

export function Calendar({ month, onMonth, start, end, onSelect, blocked, loading }: {
  month: string; onMonth: (month: string) => void; start: string; end: string;
  onSelect: (date: string) => void; blocked: string[]; loading: boolean;
}) {
  const today = indiaToday();
  const offsetMonth = (offset: number) => {
    const date = new Date(`${month}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 10);
  };
  return (
    <div className="calendar">
      <div className="calendar-navigation">
        <span>Select check-in, then check-out</span>
        <div><button type="button" aria-label="Previous month" onClick={() => onMonth(offsetMonth(-1))}
          disabled={month <= `${today.slice(0, 7)}-01`}>←</button>
          <button type="button" aria-label="Next month" onClick={() => onMonth(offsetMonth(1))}
            disabled={month >= `${addDays(today, 335).slice(0, 7)}-01`}>→</button></div>
      </div>
      <div className="calendar-months" aria-busy={loading}>
        {[0, 1].map((offset) => {
          const first = offsetMonth(offset);
          const date = new Date(`${first}T00:00:00Z`);
          const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
          const prefix = (date.getUTCDay() + 6) % 7;
          return (
            <div className="calendar-month" key={first}>
              <h4>{date.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h4>
              <div className="calendar-grid">
                {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span className="weekday" key={index}>{day}</span>)}
                {Array.from({ length: prefix }, (_, index) => <span key={`blank-${index}`} />)}
                {Array.from({ length: days }, (_, index) => {
                  const value = addDays(first, index);
                  const checkoutAllowed = start && !end && value > start && !blocked.some((day) => day >= start && day < value);
                  const disabled = loading || value < today || value > addDays(today, 365) ||
                    (blocked.includes(value) && !checkoutAllowed);
                  const selected = value === start || value === end;
                  const inside = start && end && value > start && value < end;
                  return <button type="button" key={value} disabled={disabled}
                    aria-label={`${new Date(dateNumber(value)).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}${value === start ? ", check-in" : value === end ? ", check-out" : ""}${blocked.includes(value) ? ", unavailable for overnight stay" : ""}`}
                    aria-pressed={selected} className={`${selected ? "selected" : ""} ${inside ? "in-range" : ""}`}
                    onClick={() => onSelect(value)}>{index + 1}</button>;
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="calendar-legend"><span><i /> Selected stay</span><span>Grey dates unavailable</span>
        {loading && <span role="status">Checking availability…</span>}</div>
    </div>
  );
}
