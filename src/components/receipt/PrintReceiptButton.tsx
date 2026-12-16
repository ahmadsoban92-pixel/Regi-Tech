"use client";

export function PrintReceiptButton() {
  return <button className="rounded-md bg-[#ffd600] px-5 py-3 font-semibold text-[#111] hover:bg-[#ffe040]" onClick={() => window.print()} type="button">Print receipt</button>;
}
