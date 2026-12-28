"use client";

import { CalendarDays, X } from "lucide-react";
import { useId, useState } from "react";
import { th } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { thaiDay, thaiMonth, type LocalDate } from "@/domain/cycle";

const toDate = (d: LocalDate) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)));
const toLocal = (d: Date): LocalDate => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const buddhist = (d: Date) => String(d.getFullYear() + 543);

export function DateField({ label, name, value: controlled, defaultValue = "", onChange, min, max, today, optional }: { label: string; name: string; value?: LocalDate; defaultValue?: LocalDate; onChange?: (d: LocalDate) => void; min?: LocalDate; max?: LocalDate; today: LocalDate; optional?: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const set = (d: LocalDate) => { setOwn(d); onChange?.(d); };
  const now = toDate(today);
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input type="hidden" name={name} value={value} />
      <div className="relative">
        <Popover open={open} onOpenChange={setOpen} modal>
          <PopoverTrigger asChild>
            <Button id={id} type="button" variant="ghost" className="min-h-[46px] w-full justify-between rounded-2xl border bg-black/25 px-4 text-white hover:bg-black/35 active:scale-100">
              {value ? `${thaiDay(value)} ${thaiMonth(value).split(" ")[1]}` : <span className="text-muted-foreground">เลือกวัน</span>}
              {!(optional && value) && <CalendarDays className="text-soft" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start">
            <Calendar
              mode="single"
              locale={th}
              today={now}
              captionLayout="dropdown"
              startMonth={min ? toDate(min) : new Date(now.getFullYear() - 5, 0)}
              endMonth={max ? toDate(max) : new Date(now.getFullYear() + 30, 11)}
              defaultMonth={value ? toDate(value) : now}
              selected={value ? toDate(value) : undefined}
              disabled={[...(min ? [{ before: toDate(min) }] : []), ...(max ? [{ after: toDate(max) }] : [])]}
              formatters={{ formatYearDropdown: buddhist }}
              onSelect={(d) => { if (d) set(toLocal(d)); setOpen(false); }}
            />
          </PopoverContent>
        </Popover>
        {optional && value && <Button type="button" variant="ghost" size="icon" aria-label={`ล้าง ${label}`} className="absolute top-px right-0.5" onClick={() => set("")}><X /></Button>}
      </div>
    </div>
  );
}
