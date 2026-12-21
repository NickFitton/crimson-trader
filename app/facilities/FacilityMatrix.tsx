"use client";

import { useState } from "react";
import { IconToolsKitchen2, IconHammer, IconShirt, IconAxe } from "@tabler/icons-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { facilities } from "./plans";

const icons = [IconToolsKitchen2, IconHammer, IconShirt, IconAxe];
const slots = Array.from({ length: 8 }, (_, i) => i + 1);

export function FacilityMatrix() {
  const [limit, setLimit] = useState(8);
  return (
    <Tabs defaultValue={facilities[0].name}>
      <TabsList
        aria-label="Facility type"
        className="w-full group-data-horizontal/tabs:h-14 sm:group-data-horizontal/tabs:h-11"
      >
        {facilities.map(({ name }, index) => {
          const Icon = icons[index];
          return (
            <TabsTrigger
              key={name}
              value={name}
              className="flex-col gap-1 px-0 sm:flex-row sm:gap-2 sm:text-sm"
            >
              <Icon />
              {name}
            </TabsTrigger>
          );
        })}
      </TabsList>
      <fieldset className="my-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <legend className="float-left text-sm font-medium">Selling slots</legend>
        <div className="flex flex-1 sm:max-w-sm">
          {slots.map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={limit === slot}
              onClick={() => setLimit(slot)}
              className="h-9 flex-1 cursor-pointer border border-r-0 text-sm last:border-r hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {slot}
            </button>
          ))}
        </div>
      </fieldset>
      {facilities.map((facility) => (
        <TabsContent key={facility.name} value={facility.name}>
          <Matrix facility={facility} limit={limit} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function Matrix({
  facility: { name, plans, tip },
  limit,
}: {
  facility: (typeof facilities)[number];
  limit: number;
}) {
  const [column, setColumn] = useState(0);
  const visibility = (index: number) => (index === column ? "" : "hidden sm:table-cell");
  return (
    <>
      <label className="mb-3 flex items-center gap-3 text-sm sm:hidden">
        Unique bonus
        <select
          className="h-9 flex-1 border px-2"
          value={column}
          onChange={(event) => setColumn(Number(event.target.value))}
        >
          {plans.map(({ bonus }, index) => (
            <option key={bonus} value={index}>
              {bonus}
            </option>
          ))}
        </select>
      </label>
      <div className="mb-3 space-y-1 text-sm">
        <p>
          <strong className="font-medium">Customer response</strong> · At popularity level 5, adjust
          each price in Manage Goods until the response matches the label beside the good. While
          leveling up, aim for Positive.
        </p>
        <p className="text-muted-foreground">
          Favorable (green) means customers like the price. Mixed (yellow) means opinions vary.
          Unsure (orange) means customers hesitate at the higher price.
        </p>
      </div>
      <table className="w-full table-fixed border-collapse border text-left text-sm [&_td]:border [&_th]:border">
        <caption className="sr-only">
          {name} recommendations for {limit} slots
        </caption>
        <thead className="bg-stone-800 text-white">
          <tr>
            <th scope="col" className="w-12 text-center font-medium sm:w-16">
              Slot
            </th>
            {plans.map(({ bonus }, i) => (
              <th scope="col" key={bonus} className={visibility(i) + " px-3 py-3 font-medium"}>
                {bonus} <span className="ml-1 text-xs text-orange-200">+20% price</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => (
            <tr key={slot} className={slot > limit ? "bg-muted/50 text-muted-foreground" : ""}>
              <th scope="row" className="text-center font-medium">
                <span
                  className={
                    slot <= limit
                      ? "inline-grid size-6 place-items-center rounded-full bg-accent text-accent-foreground"
                      : ""
                  }
                >
                  {slot}
                </span>
              </th>
              {plans.map(({ bonus, goods }, i) => {
                const [good, response] = goods[slot - 1];
                return (
                  <td key={bonus} className={visibility(i) + " px-3 py-2"}>
                    <div className="flex flex-wrap items-center justify-between gap-x-2">
                      <span className="font-medium">{good}</span>
                      <span className="text-xs text-muted-foreground">{response}</span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-accent text-accent-foreground">
          <tr>
            <th scope="row" className="text-center text-xs font-medium">
              All 8<br />
              slots
            </th>
            {plans.map(({ bonus, price, customers, speed }, i) => (
              <td key={bonus} className={visibility(i) + " px-3 py-3"}>
                <div className="font-medium">{price}</div>
                <div className="text-xs">
                  Customers +{customers}%{speed && " · Work speed +" + speed + "%"}
                </div>
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
      <p className="mt-4 text-sm">
        <strong className="font-medium">Slot strategy</strong> · {tip}
      </p>
      <div className="mt-4 space-y-2 text-sm text-muted-foreground">
        <p>
          Matching goods get the unique price bonus. The bottom row shows additional bonuses with
          all eight slots filled. For fewer slots, the numbered picks prioritize matching goods and
          may miss some bonuses.
        </p>
      </div>
    </>
  );
}
