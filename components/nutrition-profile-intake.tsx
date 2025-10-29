"use client";

import { useCallback, useMemo, useState } from "react";
import type { UseChatHelpers } from "@ai-sdk/react";
import type { ChatMessage } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type NutritionProfileIntakeProps = {
  sendMessage: UseChatHelpers<ChatMessage>["sendMessage"];
  isSubmitting?: boolean;
};

export function NutritionProfileIntake({
  sendMessage,
  isSubmitting,
}: NutritionProfileIntakeProps) {
  const [age, setAge] = useState(25);
  const [weightKg, setWeightKg] = useState(75);
  const [heightCm, setHeightCm] = useState(175);
  const [gender, setGender] = useState("male");
  const [allergies, setAllergies] = useState("");
  const [preferredFoods, setPreferredFoods] = useState("");
  const [dislikedFoods, setDislikedFoods] = useState("");
  const [dietaryRestriction, setDietaryRestriction] = useState("none");
  const [mealsPerDay, setMealsPerDay] = useState(3);
  const [trainingSchedule, setTrainingSchedule] = useState(
    "3 ימים בשבוע כוח + קרדיו"
  );
  const [goal, setGoal] = useState("cutting");

  const formattedProfile = useMemo(() => {
    return [
      "צור תוכנית תזונה עבור פרופיל המשתמש הזה:",
      "",
      "פרופיל משתמש:",
      `- גיל: ${age}`,
      `- מין: ${gender}`,
      `- גובה: ${heightCm} ס"מ`,
      `- משקל: ${weightKg} ק"ג`,
      `- מטרה: ${goal}`,
      `- רמת פעילות וימי אימון: ${trainingSchedule}`,
      `- מספר ארוחות ביום: ${mealsPerDay}`,
      `- העדפות מזון: ${preferredFoods || "-"}`,
      `- מזונות לא אהובים: ${dislikedFoods || "-"}`,
      `- אלרגיות והגבלות: ${allergies || "-"}`,
      `- סגנון תזונה: ${dietaryRestriction}`,
      `- כישורי בישול וזמן: בישול ביתי טיפוסי, 20-30 דקות/ארוחה`,
    ].join("\n");
  }, [
    age,
    allergies,
    dietaryRestriction,
    dislikedFoods,
    gender,
    heightCm,
    mealsPerDay,
    preferredFoods,
    trainingSchedule,
    weightKg,
    goal,
  ]);

  const onSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      sendMessage({
        role: "user",
        parts: [
          {
            type: "text",
            text: formattedProfile,
          },
        ],
      });
    },
    [formattedProfile, sendMessage]
  );

  return (
    <form className="grid gap-3 p-2 md:p-0" onSubmit={onSubmit}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="grid gap-1">
          <Label htmlFor="age">גיל</Label>
          <Input
            id="age"
            inputMode="numeric"
            min={10}
            className="ring-0"
            onChange={(e) => setAge(Number(e.target.value))}
            required
            type="number"
            value={age}
          />
        </div>

        <div className="grid gap-1">
          <Label htmlFor="weight">משקל (ק"ג)</Label>
          <Input
            id="weight"
            inputMode="decimal"
            min={20}
            onChange={(e) => setWeightKg(Number(e.target.value))}
            required
            step="0.1"
            type="number"
            value={weightKg}
          />
        </div>

        <div className="grid gap-1">
          <Label htmlFor="height">גובה (ס"מ)</Label>
          <Input
            id="height"
            inputMode="numeric"
            min={100}
            onChange={(e) => setHeightCm(Number(e.target.value))}
            required
            type="number"
            value={heightCm}
          />
        </div>

        <div className="grid gap-1">
          <Label htmlFor="gender">מין</Label>
          <Select onValueChange={setGender} value={gender} dir="rtl">
            <SelectTrigger id="gender">
              <SelectValue placeholder="בחר מין" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">זכר</SelectItem>
              <SelectItem value="female">נקבה</SelectItem>
              <SelectItem value="other">אחר</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="grid gap-1">
          <Label htmlFor="goal">מטרה</Label>
          <Select onValueChange={setGoal} value={goal} dir="rtl">
            <SelectTrigger id="goal">
              <SelectValue placeholder="בחר מטרה" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cutting">חיתוך (ירידה במשקל)</SelectItem>
              <SelectItem value="maintenance">שמירה על משקל</SelectItem>
              <SelectItem value="bulking">עלייה במשקל</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1">
          <Label htmlFor="meals">ארוחות ביום</Label>
          <Input
            id="meals"
            inputMode="numeric"
            min={2}
            max={6}
            onChange={(e) => setMealsPerDay(Number(e.target.value))}
            required
            type="number"
            value={mealsPerDay}
          />
        </div>

        <div className="grid gap-1">
          <Label htmlFor="diet">סגנון תזונה</Label>
          <Select
            dir="rtl"
            onValueChange={setDietaryRestriction}
            value={dietaryRestriction}
          >
            <SelectTrigger id="diet">
              <SelectValue placeholder="בחר סגנון תזונה" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">ללא הגבלות</SelectItem>
              <SelectItem value="mediterranean">ים תיכוני</SelectItem>
              <SelectItem value="keto">קטו</SelectItem>
              <SelectItem value="low-carb">דל פחמימות</SelectItem>
              <SelectItem value="vegetarian">צמחוני</SelectItem>
              <SelectItem value="vegan">טבעוני</SelectItem>
              <SelectItem value="pescatarian">פסקטריאני</SelectItem>
              <SelectItem value="gluten-free">ללא גלוטן</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-1">
        <Label htmlFor="training">לוח אימונים</Label>
        <Input
          id="training"
          onChange={(e) => setTrainingSchedule(e.target.value)}
          required
          type="text"
          value={trainingSchedule}
        />
      </div>

      <div className="grid gap-1">
        <Label htmlFor="preferred">מזונות מועדפים</Label>
        <Textarea
          id="preferred"
          onChange={(e) => setPreferredFoods(e.target.value)}
          placeholder="למשל: עוף, סלמון, אורז, שיבולת שועל, פירות יער"
          value={preferredFoods}
        />
      </div>

      <div className="grid gap-1">
        <Label htmlFor="disliked">מזונות לא אהובים</Label>
        <Textarea
          id="disliked"
          onChange={(e) => setDislikedFoods(e.target.value)}
          placeholder="למשל: פטריות, כוסברה"
          value={dislikedFoods}
        />
      </div>

      <div className="grid gap-1">
        <Label htmlFor="allergies">אלרגיות והגבלות</Label>
        <Textarea
          id="allergies"
          onChange={(e) => setAllergies(e.target.value)}
          placeholder="למשל: בוטנים, לקטוז"
          value={allergies}
        />
      </div>

      <div className="pt-2">
        <Button
          aria-label="צור תוכנית תזונה"
          disabled={isSubmitting}
          className="bg-[#F17E32] text-white"
          title="צור תוכנית תזונה"
          type="submit"
        >
          {isSubmitting ? "שולח..." : "צור תוכנית תזונה"}
        </Button>
      </div>
    </form>
  );
}
