import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  HeartPulse,
  Home,
  Landmark,
  Lock,
  Shield,
  ShieldCheck,
  Stethoscope,
  Umbrella,
  User,
  Users,
  Briefcase,
  HelpCircle,
  Smile,
} from "lucide-react-native";
import Colors from "@/constants/colors";
import { QuoteField, submitInsuranceQuote } from "@/lib/backend";

/* ------------------------------------------------------------------ */
/* Types & options                                                     */
/* ------------------------------------------------------------------ */

type CoverageId =
  | "mortgage"
  | "term"
  | "whole"
  | "universal"
  | "ci"
  | "di"
  | "health"
  | "ltc"
  | "unsure";

type IconType = React.ComponentType<{ size?: number; color?: string }>;

const COVERAGES: { id: CoverageId; title: string; blurb: string; icon: IconType }[] = [
  { id: "mortgage", title: "Mortgage Protection", blurb: "Pay off the home if something happens to you", icon: Home },
  { id: "term", title: "Term Life", blurb: "Affordable coverage for 10, 20 or 30 years", icon: Shield },
  { id: "whole", title: "Whole Life / Estate", blurb: "Permanent coverage, estate & legacy planning", icon: Landmark },
  { id: "universal", title: "Universal Life", blurb: "Permanent coverage with tax-sheltered investing", icon: Umbrella },
  { id: "ci", title: "Critical Illness", blurb: "Lump sum on diagnosis of cancer, heart attack, stroke", icon: HeartPulse },
  { id: "di", title: "Disability Income", blurb: "Replace your paycheque if you can't work", icon: Briefcase },
  { id: "health", title: "Health & Dental", blurb: "Drugs, dental, vision and paramedical", icon: Smile },
  { id: "ltc", title: "Long-Term Care", blurb: "Help paying for care later in life", icon: Users },
  { id: "unsure", title: "Not sure yet", blurb: "Help me figure out what I need", icon: HelpCircle },
];

const PROVINCES = ["ON", "BC", "AB", "QC", "MB", "SK", "NS", "NB", "NL", "PE", "YT", "NT", "NU"];

const CONDITIONS = [
  "High blood pressure",
  "High cholesterol",
  "Diabetes",
  "Heart disease",
  "Cancer",
  "Stroke",
  "Asthma / COPD",
  "Anxiety / Depression",
  "Sleep apnea",
  "Back / joint issues",
  "Kidney / liver",
  "Other",
];

const FAMILY_HISTORY = ["Heart disease", "Cancer", "Stroke", "Diabetes", "Kidney disease", "Alzheimer's / dementia"];

const ESTATE_GOALS = ["Final expenses", "Cover taxes on estate", "Leave a legacy", "Charitable giving", "Business succession", "Cottage / property transfer"];

type Form = {
  coverages: CoverageId[];
  // mortgage
  mortgageBalance: string;
  mortgageYears: string;
  mortgagePayment: string;
  mortgageCoBorrower: string;
  // term
  termAmount: string;
  termLength: string;
  // whole / universal
  estateValue: string;
  estateGoals: string[];
  permanentAmount: string;
  // ci
  ciAmount: string;
  // di
  diIncome: string;
  diReplace: string;
  diOccupation: string;
  diSelfEmployed: string;
  diGroup: string;
  // health
  healthWho: string;
  // ltc
  ltcNotes: string;
  // general
  budget: string;
  existingCoverage: string;
  existingDetails: string;
  // about
  firstName: string;
  lastName: string;
  age: string;
  sex: string;
  province: string;
  smoking: string;
  heightFt: string;
  heightIn: string;
  weightLb: string;
  maritalStatus: string;
  dependents: string;
  annualIncome: string;
  occupation: string;
  // health
  overallHealth: string;
  takesMeds: string;
  medications: string;
  conditions: string[];
  conditionDetails: string;
  hospitalized: string;
  familyHistory: string[];
  alcohol: string;
  riskyActivities: string;
  declined: string;
  // contact
  email: string;
  phone: string;
  contactMethod: string;
  bestTime: string;
  notes: string;
  consent: boolean;
  website: string;
};

const EMPTY: Form = {
  coverages: [],
  mortgageBalance: "",
  mortgageYears: "",
  mortgagePayment: "",
  mortgageCoBorrower: "",
  termAmount: "",
  termLength: "",
  estateValue: "",
  estateGoals: [],
  permanentAmount: "",
  ciAmount: "",
  diIncome: "",
  diReplace: "",
  diOccupation: "",
  diSelfEmployed: "",
  diGroup: "",
  healthWho: "",
  ltcNotes: "",
  budget: "",
  existingCoverage: "",
  existingDetails: "",
  firstName: "",
  lastName: "",
  age: "",
  sex: "",
  province: "ON",
  smoking: "",
  heightFt: "",
  heightIn: "",
  weightLb: "",
  maritalStatus: "",
  dependents: "",
  annualIncome: "",
  occupation: "",
  overallHealth: "",
  takesMeds: "",
  medications: "",
  conditions: [],
  conditionDetails: "",
  hospitalized: "",
  familyHistory: [],
  alcohol: "",
  riskyActivities: "",
  declined: "",
  email: "",
  phone: "",
  contactMethod: "",
  bestTime: "",
  notes: "",
  consent: false,
  website: "",
};

const DRAFT_KEY = "insurance-quote-draft-v1";

const STEPS = [
  { title: "Coverage", icon: Shield },
  { title: "Details", icon: Activity },
  { title: "About you", icon: User },
  { title: "Health", icon: Stethoscope },
  { title: "Contact", icon: Lock },
] as const;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const digits = (v: string) => v.replace(/[^0-9]/g, "");
const money = (v: string) => {
  const d = digits(v);
  if (!d) return "";
  return Number(d).toLocaleString("en-CA");
};
const tap = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => undefined);
};

function buildFields(f: Form): QuoteField[] {
  const out: QuoteField[] = [];
  const add = (label: string, value: string | undefined) => {
    if (value && value.trim()) out.push({ label, value: value.trim() });
  };
  const $ = (v: string) => (digits(v) ? `$${money(v)}` : "");
  const has = (id: CoverageId) => f.coverages.includes(id);

  add("Name", `${f.firstName} ${f.lastName}`);
  add("Email", f.email);
  add("Phone", f.phone);
  add("Preferred contact", f.contactMethod);
  add("Best time to reach", f.bestTime);
  add("Coverage interested in", f.coverages.map((c) => COVERAGES.find((x) => x.id === c)?.title ?? c).join(", "));

  if (has("mortgage")) {
    add("Mortgage balance", $(f.mortgageBalance));
    add("Mortgage years remaining", f.mortgageYears);
    add("Mortgage monthly payment", $(f.mortgagePayment));
    add("Mortgage co-borrower", f.mortgageCoBorrower);
  }
  if (has("term")) {
    add("Term life amount", $(f.termAmount));
    add("Term length", f.termLength);
  }
  if (has("whole") || has("universal")) {
    add("Estimated estate value", $(f.estateValue));
    add("Estate planning goals", f.estateGoals.join(", "));
    add("Permanent coverage amount", $(f.permanentAmount));
  }
  if (has("ci")) add("Critical illness amount", f.ciAmount.startsWith("$") ? f.ciAmount : $(f.ciAmount));
  if (has("di")) {
    add("Disability: income to replace (annual)", $(f.diIncome));
    add("Disability: % of income to replace", f.diReplace);
    add("Disability: occupation duties", f.diOccupation);
    add("Disability: self-employed", f.diSelfEmployed);
    add("Disability: group LTD at work", f.diGroup);
  }
  if (has("health")) add("Health & dental for", f.healthWho);
  if (has("ltc")) add("Long-term care notes", f.ltcNotes);
  add("Monthly budget", f.budget);
  add("Existing coverage", f.existingCoverage);
  add("Existing coverage details", f.existingDetails);

  add("Age", f.age);
  add("Sex at birth", f.sex);
  add("Province", f.province);
  add("Smoking / nicotine", f.smoking);
  if (f.heightFt) add("Height", `${f.heightFt}' ${f.heightIn || 0}"`);
  if (f.weightLb) add("Weight", `${f.weightLb} lb`);
  add("Marital status", f.maritalStatus);
  add("Dependents", f.dependents);
  add("Annual income", $(f.annualIncome));
  add("Occupation", f.occupation);

  add("Overall health", f.overallHealth);
  add("Takes prescription medication", f.takesMeds);
  add("Medications", f.medications);
  add("Medical conditions", f.conditions.join(", "));
  add("Condition details", f.conditionDetails);
  add("Hospitalized / surgery in last 5 years", f.hospitalized);
  add("Family history before age 60", f.familyHistory.join(", "));
  add("Alcohol use", f.alcohol);
  add("Risky activities", f.riskyActivities);
  add("Previously declined or rated", f.declined);
  add("Notes", f.notes);
  return out;
}

function estimateNeed(f: Form): number | null {
  // Quick DIME-style needs estimate shown as a helpful guide on the review step
  const income = Number(digits(f.annualIncome)) || 0;
  const mortgage = Number(digits(f.mortgageBalance)) || 0;
  const dependents = Number(digits(f.dependents)) || 0;
  if (!income && !mortgage) return null;
  const multiplier = f.maritalStatus === "Married / Common-law" ? 8 : 10;
  return Math.round(income * (dependents > 0 ? multiplier : 5) + mortgage + dependents * 50000 + 25000);
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function Label({ children, optional }: { children: string; optional?: boolean }) {
  return (
    <Text style={s.label}>
      {children}
      {optional ? <Text style={s.optional}>  optional</Text> : null}
    </Text>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
  prefix,
  suffix,
  keyboard,
  optional,
  multiline,
  autoCapitalize,
  testID,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  keyboard?: "default" | "numeric" | "email-address" | "phone-pad";
  optional?: boolean;
  multiline?: boolean;
  autoCapitalize?: "none" | "words" | "sentences";
  testID?: string;
  error?: string;
}) {
  const [focused, setFocused] = useState<boolean>(false);
  return (
    <View style={s.field}>
      <Label optional={optional}>{label}</Label>
      <View style={[s.inputWrap, focused && s.inputFocused, !!error && s.inputError, multiline && s.inputMulti]}>
        {prefix ? <Text style={s.affix}>{prefix}</Text> : null}
        <TextInput
          testID={testID}
          style={[s.input, multiline && s.inputMultiText]}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={Colors.textMuted}
          keyboardType={keyboard ?? "default"}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {suffix ? <Text style={s.affix}>{suffix}</Text> : null}
      </View>
      {error ? <Text style={s.errorText}>{error}</Text> : null}
    </View>
  );
}

function Segments({
  label,
  options,
  value,
  onChange,
  optional,
  error,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
  error?: string;
}) {
  return (
    <View style={s.field}>
      <Label optional={optional}>{label}</Label>
      <View style={s.chipRow}>
        {options.map((o) => {
          const active = value === o;
          return (
            <Pressable
              key={o}
              onPress={() => {
                tap();
                onChange(active ? "" : o);
              }}
              style={({ pressed }) => [s.chip, active && s.chipActive, pressed && s.pressed]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              {active ? <Check size={14} color="#fff" /> : null}
              <Text style={[s.chipText, active && s.chipTextActive]}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={s.errorText}>{error}</Text> : null}
    </View>
  );
}

function MultiChips({
  label,
  options,
  values,
  onToggle,
  optional,
}: {
  label: string;
  options: string[];
  values: string[];
  onToggle: (v: string) => void;
  optional?: boolean;
}) {
  return (
    <View style={s.field}>
      <Label optional={optional}>{label}</Label>
      <View style={s.chipRow}>
        {options.map((o) => {
          const active = values.includes(o);
          return (
            <Pressable
              key={o}
              onPress={() => {
                tap();
                onToggle(o);
              }}
              style={({ pressed }) => [s.chip, active && s.chipActive, pressed && s.pressed]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
            >
              {active ? <Check size={14} color="#fff" /> : null}
              <Text style={[s.chipText, active && s.chipTextActive]}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Card({ title, icon: Icon, children, subtitle }: { title: string; icon: IconType; children: React.ReactNode; subtitle?: string }) {
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.cardIcon}>
          <Icon size={18} color={Colors.primary} />
        </View>
        <View style={s.flex1}>
          <Text style={s.cardTitle}>{title}</Text>
          {subtitle ? <Text style={s.cardSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function InsuranceQuoteScreen() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [step, setStep] = useState<number>(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const progress = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  // Restore draft
  useEffect(() => {
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as { form?: Partial<Form>; step?: number };
          if (parsed.form) setForm({ ...EMPTY, ...parsed.form, consent: false, website: "" });
          if (typeof parsed.step === "number") setStep(Math.min(Math.max(parsed.step, 0), STEPS.length - 1));
        }
      })
      .catch(() => undefined)
      .finally(() => setHydrated(true));
  }, []);

  // Save draft
  useEffect(() => {
    if (!hydrated || doneId) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({ form, step })).catch(() => undefined);
    }, 400);
    return () => clearTimeout(t);
  }, [form, step, hydrated, doneId]);

  useEffect(() => {
    Animated.spring(progress, {
      toValue: (step + 1) / STEPS.length,
      friction: 9,
      tension: 60,
      useNativeDriver: false,
    }).start();
  }, [step, progress]);

  const set = useCallback(<K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }, []);

  const toggleIn = useCallback((key: "estateGoals" | "conditions" | "familyHistory", v: string) => {
    setForm((prev) => {
      const list = prev[key];
      return { ...prev, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] };
    });
  }, []);

  const toggleCoverage = useCallback((id: CoverageId) => {
    tap();
    setForm((prev) => {
      const has = prev.coverages.includes(id);
      return { ...prev, coverages: has ? prev.coverages.filter((c) => c !== id) : [...prev.coverages, id] };
    });
    setErrors((prev) => ({ ...prev, coverages: "" }));
  }, []);

  const has = (id: CoverageId) => form.coverages.includes(id);

  const validate = (i: number): Record<string, string> => {
    const e: Record<string, string> = {};
    if (i === 0 && form.coverages.length === 0) e.coverages = "Choose at least one type of coverage.";
    if (i === 2) {
      if (!form.firstName.trim()) e.firstName = "Required";
      if (!form.lastName.trim()) e.lastName = "Required";
      const age = Number(digits(form.age));
      if (!age || age < 16 || age > 90) e.age = "Enter an age between 16 and 90";
      if (!form.sex) e.sex = "Required for accurate pricing";
      if (!form.smoking) e.smoking = "Required — this has the biggest effect on price";
    }
    if (i === 3) {
      if (!form.overallHealth) e.overallHealth = "Required";
      if (!form.takesMeds) e.takesMeds = "Required";
      if (form.takesMeds === "Yes" && !form.medications.trim()) e.medications = "List your medications";
    }
    if (i === 4) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = "Enter a valid email";
      if (form.contactMethod === "Phone" && digits(form.phone).length < 10) e.phone = "Enter a 10-digit phone number";
      if (!form.consent) e.consent = "Please confirm to continue";
    }
    return e;
  };

  const animateTo = (next: number) => {
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setStep(next);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
  };

  const goNext = () => {
    const e = validate(step);
    if (Object.keys(e).filter((k) => e[k]).length) {
      setErrors(e);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
      return;
    }
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (step < STEPS.length - 1) animateTo(step + 1);
    else void submit();
  };

  const goBack = () => {
    if (step === 0) {
      if (router.canGoBack()) router.back();
      else router.replace("/");
      return;
    }
    animateTo(step - 1);
  };

  const submit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { id } = await submitInsuranceQuote({
        contactName: `${form.firstName} ${form.lastName}`.trim(),
        contactEmail: form.email.trim(),
        consent: form.consent,
        website: form.website,
        fields: buildFields(form),
      });
      await AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setDoneId(id || "received");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const startOver = () => {
    setForm(EMPTY);
    setStep(0);
    setDoneId(null);
    setErrors({});
  };

  const need = useMemo(() => estimateNeed(form), [form]);
  const progressWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  if (doneId) {
    return <SuccessView name={form.firstName} onHome={() => router.replace("/")} onAgain={startOver} />;
  }

  return (
    <SafeAreaView style={s.container} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView style={s.flex1} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {/* Header */}
        <View style={s.header}>
          <Pressable onPress={goBack} style={s.backBtn} hitSlop={10} accessibilityLabel="Back" testID="quote-back">
            <ArrowLeft size={22} color={Colors.primary} />
          </Pressable>
          <View style={s.flex1}>
            <Text style={s.headerEyebrow}>Step {step + 1} of {STEPS.length}</Text>
            <Text style={s.headerTitle}>{STEPS[step].title}</Text>
          </View>
          <View style={s.secureBadge}>
            <Lock size={12} color={Colors.success} />
            <Text style={s.secureText}>Private</Text>
          </View>
        </View>
        <View style={s.progressTrack}>
          <Animated.View style={[s.progressFill, { width: progressWidth }]} />
        </View>
        <View style={s.stepDots}>
          {STEPS.map((st, i) => {
            const Icon = st.icon;
            const done = i < step;
            const active = i === step;
            return (
              <View key={st.title} style={s.stepDotWrap}>
                <View style={[s.stepDot, done && s.stepDotDone, active && s.stepDotActive]}>
                  {done ? <Check size={12} color="#fff" /> : <Icon size={12} color={active ? "#fff" : Colors.textLight} />}
                </View>
                <Text style={[s.stepDotLabel, (active || done) && s.stepDotLabelActive]} numberOfLines={1}>
                  {st.title}
                </Text>
              </View>
            );
          })}
        </View>

        <ScrollView
          ref={scrollRef}
          style={s.flex1}
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fade }}>
            {step === 0 && (
              <View>
                <LinearGradient colors={[Colors.primary, Colors.primaryLight]} style={s.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <ShieldCheck size={30} color="#b3d9ff" />
                  <Text style={s.heroTitle}>Get a personalized insurance quote</Text>
                  <Text style={s.heroText}>
                    Takes about 4 minutes. We compare leading Canadian insurers and an advisor follows up with options — no obligation.
                  </Text>
                </LinearGradient>
                <Text style={s.sectionLead}>What would you like to protect?</Text>
                <Text style={s.sectionHint}>Select all that apply.</Text>
                <View style={s.coverGrid}>
                  {COVERAGES.map((c) => {
                    const active = has(c.id);
                    const Icon = c.icon;
                    return (
                      <Pressable
                        key={c.id}
                        testID={`coverage-${c.id}`}
                        onPress={() => toggleCoverage(c.id)}
                        style={({ pressed }) => [s.coverCard, active && s.coverCardActive, pressed && s.pressed]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: active }}
                      >
                        <View style={[s.coverIcon, active && s.coverIconActive]}>
                          <Icon size={20} color={active ? "#fff" : Colors.primary} />
                        </View>
                        <View style={s.flex1}>
                          <Text style={[s.coverTitle, active && s.coverTitleActive]}>{c.title}</Text>
                          <Text style={[s.coverBlurb, active && s.coverBlurbActive]}>{c.blurb}</Text>
                        </View>
                        <View style={[s.checkbox, active && s.checkboxActive]}>{active ? <Check size={14} color={Colors.primary} /> : null}</View>
                      </Pressable>
                    );
                  })}
                </View>
                {errors.coverages ? <Text style={s.errorBanner}>{errors.coverages}</Text> : null}
              </View>
            )}

            {step === 1 && (
              <View>
                <Text style={s.sectionLead}>Tell us about the coverage you need</Text>
                <Text style={s.sectionHint}>Rough numbers are fine — your advisor will fine-tune them.</Text>

                {has("mortgage") && (
                  <Card title="Mortgage protection" icon={Home}>
                    <Input label="Mortgage balance" prefix="$" keyboard="numeric" value={form.mortgageBalance} onChange={(v) => set("mortgageBalance", money(v))} placeholder="450,000" />
                    <View style={s.row2}>
                      <View style={s.flex1}>
                        <Input label="Years remaining" keyboard="numeric" value={form.mortgageYears} onChange={(v) => set("mortgageYears", digits(v).slice(0, 2))} placeholder="22" suffix="yrs" />
                      </View>
                      <View style={s.flex1}>
                        <Input label="Monthly payment" prefix="$" keyboard="numeric" optional value={form.mortgagePayment} onChange={(v) => set("mortgagePayment", money(v))} placeholder="2,600" />
                      </View>
                    </View>
                    <Segments label="Is there a co-borrower?" options={["Yes, spouse/partner", "Yes, other", "No"]} value={form.mortgageCoBorrower} onChange={(v) => set("mortgageCoBorrower", v)} optional />
                  </Card>
                )}

                {has("term") && (
                  <Card title="Term life" icon={Shield}>
                    <Segments label="Coverage amount" options={["$250,000", "$500,000", "$750,000", "$1,000,000", "$2,000,000+"]} value={form.termAmount} onChange={(v) => set("termAmount", v)} />
                    <Segments label="Term length" options={["10 years", "20 years", "30 years", "To age 65", "Not sure"]} value={form.termLength} onChange={(v) => set("termLength", v)} />
                  </Card>
                )}

                {(has("whole") || has("universal")) && (
                  <Card title="Permanent life & estate planning" icon={Landmark}>
                    <Input label="Estimated estate value" prefix="$" keyboard="numeric" optional value={form.estateValue} onChange={(v) => set("estateValue", money(v))} placeholder="1,200,000" />
                    <MultiChips label="What should it accomplish?" options={ESTATE_GOALS} values={form.estateGoals} onToggle={(v) => toggleIn("estateGoals", v)} />
                    <Input label="Desired coverage amount" prefix="$" keyboard="numeric" optional value={form.permanentAmount} onChange={(v) => set("permanentAmount", money(v))} placeholder="250,000" />
                  </Card>
                )}

                {has("ci") && (
                  <Card title="Critical illness" icon={HeartPulse} subtitle="Tax-free lump sum paid on diagnosis">
                    <Segments label="Lump-sum amount" options={["$25,000", "$50,000", "$75,000", "$100,000", "$250,000+"]} value={form.ciAmount} onChange={(v) => set("ciAmount", v)} />
                  </Card>
                )}

                {has("di") && (
                  <Card title="Disability income" icon={Briefcase} subtitle="Replaces part of your income if you can't work">
                    <Input label="Annual income to protect" prefix="$" keyboard="numeric" value={form.diIncome} onChange={(v) => set("diIncome", money(v))} placeholder="85,000" />
                    <Segments label="How much of it to replace?" options={["50%", "60%", "70%", "Max available"]} value={form.diReplace} onChange={(v) => set("diReplace", v)} />
                    <Segments label="Your work is mostly…" options={["Office / professional", "Light physical", "Heavy physical / trades", "Driving"]} value={form.diOccupation} onChange={(v) => set("diOccupation", v)} />
                    <View style={s.row2}>
                      <View style={s.flex1}>
                        <Segments label="Self-employed?" options={["Yes", "No"]} value={form.diSelfEmployed} onChange={(v) => set("diSelfEmployed", v)} />
                      </View>
                      <View style={s.flex1}>
                        <Segments label="Group LTD at work?" options={["Yes", "No", "Not sure"]} value={form.diGroup} onChange={(v) => set("diGroup", v)} />
                      </View>
                    </View>
                  </Card>
                )}

                {has("health") && (
                  <Card title="Health & dental" icon={Smile}>
                    <Segments label="Who needs coverage?" options={["Just me", "Me + partner", "Family", "Lost group benefits"]} value={form.healthWho} onChange={(v) => set("healthWho", v)} />
                  </Card>
                )}

                {has("ltc") && (
                  <Card title="Long-term care" icon={Users}>
                    <Input label="Anything we should know?" multiline optional value={form.ltcNotes} onChange={(v) => set("ltcNotes", v)} placeholder="e.g. planning for parents, home care vs facility" />
                  </Card>
                )}

                <Card title="Budget & current coverage" icon={ShieldCheck}>
                  <Segments label="Comfortable monthly budget" options={["Under $50", "$50–$100", "$100–$250", "$250–$500", "$500+", "Not sure"]} value={form.budget} onChange={(v) => set("budget", v)} optional />
                  <Segments label="Do you have coverage today?" options={["None", "Group at work", "Personal policy", "Both"]} value={form.existingCoverage} onChange={(v) => set("existingCoverage", v)} optional />
                  {form.existingCoverage && form.existingCoverage !== "None" ? (
                    <Input label="Current coverage details" multiline optional value={form.existingDetails} onChange={(v) => set("existingDetails", v)} placeholder="e.g. 2x salary group life, $300k term with ABC Life" />
                  ) : null}
                </Card>
              </View>
            )}

            {step === 2 && (
              <View>
                <Text style={s.sectionLead}>A little about you</Text>
                <Text style={s.sectionHint}>Insurers price on age, sex and nicotine use.</Text>
                <Card title="Personal" icon={User}>
                  <View style={s.row2}>
                    <View style={s.flex1}>
                      <Input testID="first-name" label="First name" autoCapitalize="words" value={form.firstName} onChange={(v) => set("firstName", v)} error={errors.firstName} />
                    </View>
                    <View style={s.flex1}>
                      <Input testID="last-name" label="Last name" autoCapitalize="words" value={form.lastName} onChange={(v) => set("lastName", v)} error={errors.lastName} />
                    </View>
                  </View>
                  <View style={s.row2}>
                    <View style={s.flex1}>
                      <Input testID="age" label="Age" keyboard="numeric" value={form.age} onChange={(v) => set("age", digits(v).slice(0, 2))} placeholder="38" error={errors.age} />
                    </View>
                    <View style={s.flex2}>
                      <Segments label="Sex at birth" options={["Male", "Female"]} value={form.sex} onChange={(v) => set("sex", v)} error={errors.sex} />
                    </View>
                  </View>
                  <Segments label="Province" options={PROVINCES} value={form.province} onChange={(v) => set("province", v || "ON")} />
                </Card>

                <Card title="Smoking & nicotine" icon={Activity} subtitle="Any tobacco, vaping, nicotine gum/patches or cannabis smoking">
                  <Segments
                    label="In the last 12 months, have you used any of these?"
                    options={["Never used", "Quit over 12 months ago", "Yes — occasionally", "Yes — daily", "Cannabis only"]}
                    value={form.smoking}
                    onChange={(v) => set("smoking", v)}
                    error={errors.smoking}
                  />
                </Card>

                <Card title="Build" icon={Activity} subtitle="Helps insurers price accurately">
                  <View style={s.row3}>
                    <View style={s.flex1}>
                      <Input label="Height" keyboard="numeric" optional value={form.heightFt} onChange={(v) => set("heightFt", digits(v).slice(0, 1))} suffix="ft" placeholder="5" />
                    </View>
                    <View style={s.flex1}>
                      <Input label=" " keyboard="numeric" value={form.heightIn} onChange={(v) => set("heightIn", digits(v).slice(0, 2))} suffix="in" placeholder="10" />
                    </View>
                    <View style={s.flex1}>
                      <Input label="Weight" keyboard="numeric" optional value={form.weightLb} onChange={(v) => set("weightLb", digits(v).slice(0, 3))} suffix="lb" placeholder="175" />
                    </View>
                  </View>
                </Card>

                <Card title="Family & income" icon={Users}>
                  <Segments label="Marital status" options={["Single", "Married / Common-law", "Separated / Divorced", "Widowed"]} value={form.maritalStatus} onChange={(v) => set("maritalStatus", v)} optional />
                  <Segments label="Dependent children" options={["0", "1", "2", "3", "4+"]} value={form.dependents} onChange={(v) => set("dependents", v)} optional />
                  <Input label="Annual income" prefix="$" keyboard="numeric" optional value={form.annualIncome} onChange={(v) => set("annualIncome", money(v))} placeholder="95,000" />
                  <Input label="Occupation" optional autoCapitalize="words" value={form.occupation} onChange={(v) => set("occupation", v)} placeholder="e.g. Registered nurse" />
                </Card>
              </View>
            )}

            {step === 3 && (
              <View>
                <Text style={s.sectionLead}>Health snapshot</Text>
                <Text style={s.sectionHint}>Honest answers mean your quote won't change at underwriting.</Text>
                <Card title="Your health" icon={Stethoscope}>
                  <Segments label="How would you rate your health?" options={["Excellent", "Very good", "Good", "Fair", "Poor"]} value={form.overallHealth} onChange={(v) => set("overallHealth", v)} error={errors.overallHealth} />
                  <Segments label="Do you take any prescription medication?" options={["Yes", "No"]} value={form.takesMeds} onChange={(v) => set("takesMeds", v)} error={errors.takesMeds} />
                  {form.takesMeds === "Yes" ? (
                    <Input label="Which medications, and what for?" multiline value={form.medications} onChange={(v) => set("medications", v)} placeholder="e.g. Ramipril 5mg for blood pressure" error={errors.medications} />
                  ) : null}
                  <MultiChips label="Have you ever been diagnosed with…" options={CONDITIONS} values={form.conditions} onToggle={(v) => toggleIn("conditions", v)} optional />
                  {form.conditions.length > 0 ? (
                    <Input label="Tell us a bit more" multiline optional value={form.conditionDetails} onChange={(v) => set("conditionDetails", v)} placeholder="When diagnosed, how it's managed, any recent changes" />
                  ) : null}
                  <Segments label="Hospital stay or surgery in the last 5 years?" options={["Yes", "No"]} value={form.hospitalized} onChange={(v) => set("hospitalized", v)} optional />
                </Card>

                <Card title="Family history" icon={Users} subtitle="Parents or siblings diagnosed before age 60">
                  <MultiChips label="Select any that apply" options={FAMILY_HISTORY} values={form.familyHistory} onToggle={(v) => toggleIn("familyHistory", v)} optional />
                </Card>

                <Card title="Lifestyle" icon={Activity}>
                  <Segments label="Alcohol" options={["None", "1–7 drinks/week", "8–14 drinks/week", "15+ drinks/week"]} value={form.alcohol} onChange={(v) => set("alcohol", v)} optional />
                  <Segments label="Risky activities (scuba, aviation, motorsport, climbing)?" options={["Yes", "No"]} value={form.riskyActivities} onChange={(v) => set("riskyActivities", v)} optional />
                  <Segments label="Ever been declined or rated for insurance?" options={["Yes", "No", "Not sure"]} value={form.declined} onChange={(v) => set("declined", v)} optional />
                </Card>
              </View>
            )}

            {step === 4 && (
              <View>
                <Text style={s.sectionLead}>How should we reach you?</Text>
                <Text style={s.sectionHint}>A licensed advisor will follow up within one business day.</Text>
                <Card title="Contact" icon={Lock}>
                  <Input testID="email" label="Email" keyboard="email-address" autoCapitalize="none" value={form.email} onChange={(v) => set("email", v)} placeholder="you@example.com" error={errors.email} />
                  <Input label="Phone" keyboard="phone-pad" optional={form.contactMethod !== "Phone"} value={form.phone} onChange={(v) => set("phone", v)} placeholder="519-555-0123" error={errors.phone} />
                  <Segments label="Preferred contact" options={["Email", "Phone", "Text"]} value={form.contactMethod} onChange={(v) => set("contactMethod", v)} optional />
                  <Segments label="Best time" options={["Morning", "Afternoon", "Evening", "Anytime"]} value={form.bestTime} onChange={(v) => set("bestTime", v)} optional />
                  <Input label="Anything else?" multiline optional value={form.notes} onChange={(v) => set("notes", v)} placeholder="Questions, timing, anything we should know" />
                  {/* Honeypot (hidden from people) */}
                  <TextInput value={form.website} onChangeText={(v) => set("website", v)} style={s.honeypot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                </Card>

                <View style={s.summary}>
                  <Text style={s.summaryTitle}>Your request</Text>
                  <SummaryRow label="Coverage" value={form.coverages.map((c) => COVERAGES.find((x) => x.id === c)?.title).join(", ")} onEdit={() => animateTo(0)} />
                  <SummaryRow label="Applicant" value={`${form.firstName} ${form.lastName}, ${form.age}, ${form.sex}, ${form.province}`} onEdit={() => animateTo(2)} />
                  <SummaryRow label="Nicotine" value={form.smoking} onEdit={() => animateTo(2)} />
                  <SummaryRow label="Health" value={[form.overallHealth, form.takesMeds === "Yes" ? "takes medication" : "no medication", form.conditions.length ? `${form.conditions.length} condition(s)` : ""].filter(Boolean).join(" · ")} onEdit={() => animateTo(3)} />
                  {need ? (
                    <View style={s.needBox}>
                      <Text style={s.needLabel}>Rough life insurance need (guide only)</Text>
                      <Text style={s.needValue}>${need.toLocaleString("en-CA")}</Text>
                      <Text style={s.needHint}>Based on income, mortgage, dependents and final expenses. Your advisor will refine this.</Text>
                    </View>
                  ) : null}
                </View>

                <Pressable
                  testID="consent"
                  onPress={() => {
                    tap();
                    set("consent", !form.consent);
                  }}
                  style={[s.consent, errors.consent ? s.consentError : null]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: form.consent }}
                >
                  <View style={[s.consentBox, form.consent && s.consentBoxOn]}>{form.consent ? <Check size={14} color="#fff" /> : null}</View>
                  <Text style={s.consentText}>
                    I agree that McLaughlin Financial Group may collect the personal and health information above to prepare insurance quotes and contact me about them. It is sent securely, used only for this purpose, and never sold. I can ask for it to be deleted at any time.{" "}
                    <Text style={s.link} onPress={() => router.push("/privacy-policy")}>
                      Privacy policy
                    </Text>
                  </Text>
                </Pressable>
                {errors.consent ? <Text style={s.errorText}>{errors.consent}</Text> : null}
                {submitError ? <Text style={s.errorBanner}>{submitError}</Text> : null}
                <Text style={s.disclaimer}>
                  A quote request is not an application and does not bind coverage. Final premiums are set by the insurer after underwriting.
                </Text>
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* Footer */}
        <View style={s.footer}>
          {step > 0 ? (
            <Pressable onPress={goBack} style={({ pressed }) => [s.secondaryBtn, pressed && s.pressed]}>
              <Text style={s.secondaryBtnText}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="quote-next"
            onPress={goNext}
            disabled={submitting}
            style={({ pressed }) => [s.primaryBtn, pressed && s.pressed, submitting && s.disabled]}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={s.primaryBtnText}>
                  {step === STEPS.length - 1 ? "Request my quote" : step === 0 && form.coverages.length ? `Continue with ${form.coverages.length}` : "Continue"}
                </Text>
                <ChevronRight size={18} color="#fff" />
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SummaryRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <View style={s.summaryRow}>
      <View style={s.flex1}>
        <Text style={s.summaryLabel}>{label}</Text>
        <Text style={s.summaryValue}>{value || "—"}</Text>
      </View>
      <Pressable onPress={onEdit} hitSlop={8}>
        <Text style={s.link}>Edit</Text>
      </Pressable>
    </View>
  );
}

function SuccessView({ name, onHome, onAgain }: { name: string; onHome: () => void; onAgain: () => void }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, [scale, opacity]);
  return (
    <SafeAreaView style={s.successContainer}>
      <LinearGradient colors={[Colors.primary, Colors.primaryLight]} style={StyleSheet.absoluteFill} />
      <View style={s.successInner}>
        <Animated.View style={[s.successBadge, { transform: [{ scale }], opacity }]}>
          <CheckCircle2 size={56} color="#fff" />
        </Animated.View>
        <Animated.View style={{ opacity, alignItems: "center" }}>
          <Text style={s.successTitle}>Thank you{name ? `, ${name}` : ""}!</Text>
          <Text style={s.successText}>
            Your quote request is in. A licensed advisor at McLaughlin Financial Group will compare options from leading Canadian insurers and reach out within one business day.
          </Text>
          <View style={s.successSteps}>
            {["We review your needs", "We shop leading insurers", "You get clear options — no obligation"].map((t, i) => (
              <View key={t} style={s.successStep}>
                <View style={s.successNum}>
                  <Text style={s.successNumText}>{i + 1}</Text>
                </View>
                <Text style={s.successStepText}>{t}</Text>
              </View>
            ))}
          </View>
          <Pressable onPress={() => Linking.openURL("tel:5195100411")} style={({ pressed }) => [s.successCall, pressed && s.pressed]}>
            <Text style={s.successCallText}>Can't wait? Call 519-510-0411</Text>
          </Pressable>
          <Pressable onPress={onHome} style={({ pressed }) => [s.successHome, pressed && s.pressed]} testID="quote-done">
            <Text style={s.successHomeText}>Back to home</Text>
          </Pressable>
          <Pressable onPress={onAgain} hitSlop={8}>
            <Text style={s.successAgain}>Request another quote</Text>
          </Pressable>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundGray },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 12, backgroundColor: Colors.background },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center" },
  headerEyebrow: { fontSize: 12, fontWeight: "600", color: Colors.textLight, letterSpacing: 0.6, textTransform: "uppercase" },
  headerTitle: { fontSize: 22, fontWeight: "800", color: Colors.primary, letterSpacing: -0.4 },
  secureBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: Colors.successLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  secureText: { fontSize: 12, fontWeight: "700", color: Colors.success },
  progressTrack: { height: 4, backgroundColor: Colors.border },
  progressFill: { height: 4, backgroundColor: Colors.primary, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  stepDots: { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.background, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  stepDotWrap: { flex: 1, alignItems: "center", gap: 4 },
  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.backgroundGray, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: Colors.border },
  stepDotActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  stepDotDone: { backgroundColor: Colors.success, borderColor: Colors.success },
  stepDotLabel: { fontSize: 11, color: Colors.textLight, fontWeight: "500" },
  stepDotLabelActive: { color: Colors.primary, fontWeight: "700" },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 760, width: "100%", alignSelf: "center" },
  hero: { borderRadius: 22, padding: 22, marginBottom: 22, gap: 8 },
  heroTitle: { fontSize: 24, fontWeight: "800", color: "#fff", letterSpacing: -0.5, marginTop: 4 },
  heroText: { fontSize: 15, lineHeight: 22, color: "#cfe6ff" },
  sectionLead: { fontSize: 20, fontWeight: "800", color: Colors.text, letterSpacing: -0.3 },
  sectionHint: { fontSize: 14, color: Colors.textSecondary, marginTop: 4, marginBottom: 14 },
  coverGrid: { gap: 10 },
  coverCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 16, backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border },
  coverCardActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  coverIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center" },
  coverIconActive: { backgroundColor: "rgba(255,255,255,0.14)" },
  coverTitle: { fontSize: 16, fontWeight: "700", color: Colors.text },
  coverTitleActive: { color: "#fff" },
  coverBlurb: { fontSize: 13, color: Colors.textSecondary, marginTop: 2, lineHeight: 18 },
  coverBlurbActive: { color: "#cfe6ff" },
  checkbox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: Colors.divider, alignItems: "center", justifyContent: "center" },
  checkboxActive: { backgroundColor: "#fff", borderColor: "#fff" },
  card: { backgroundColor: Colors.background, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: Colors.borderLight, shadowColor: Colors.primary, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  cardIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "800", color: Colors.primary },
  cardSubtitle: { fontSize: 12.5, color: Colors.textLight, marginTop: 1 },
  field: { marginBottom: 14 },
  label: { fontSize: 13.5, fontWeight: "700", color: Colors.text, marginBottom: 8 },
  optional: { fontSize: 12, fontWeight: "500", color: Colors.textMuted },
  inputWrap: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderColor: Colors.border, borderRadius: 12, backgroundColor: Colors.backgroundAlt, paddingHorizontal: 12, minHeight: 48 },
  inputFocused: { borderColor: Colors.primary, backgroundColor: Colors.background },
  inputError: { borderColor: Colors.error },
  inputMulti: { alignItems: "flex-start", paddingVertical: 8 },
  input: { flex: 1, fontSize: 16, color: Colors.text, paddingVertical: 10 },
  inputMultiText: { minHeight: 70, textAlignVertical: "top" },
  affix: { fontSize: 15, color: Colors.textLight, fontWeight: "600", marginHorizontal: 2 },
  errorText: { color: Colors.error, fontSize: 12.5, marginTop: 6, fontWeight: "600" },
  errorBanner: { color: Colors.error, backgroundColor: Colors.errorLight, padding: 12, borderRadius: 12, marginTop: 12, fontWeight: "600", overflow: "hidden" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.background },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 14, color: Colors.text, fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.6 },
  row2: { flexDirection: "row", gap: 10 },
  row3: { flexDirection: "row", gap: 8 },
  honeypot: { position: "absolute", width: 1, height: 1, opacity: 0, left: -1000 },
  summary: { backgroundColor: Colors.background, borderRadius: 18, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: Colors.accentMedium },
  summaryTitle: { fontSize: 16, fontWeight: "800", color: Colors.primary, marginBottom: 8 },
  summaryRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.borderLight, gap: 10 },
  summaryLabel: { fontSize: 12, color: Colors.textLight, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4 },
  summaryValue: { fontSize: 14.5, color: Colors.text, marginTop: 2, fontWeight: "500" },
  needBox: { marginTop: 12, backgroundColor: Colors.accentLight, borderRadius: 14, padding: 14 },
  needLabel: { fontSize: 12.5, color: Colors.textSecondary, fontWeight: "600" },
  needValue: { fontSize: 28, fontWeight: "800", color: Colors.primary, letterSpacing: -0.6, marginVertical: 2 },
  needHint: { fontSize: 12, color: Colors.textLight, lineHeight: 17 },
  consent: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border },
  consentError: { borderColor: Colors.error },
  consentBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: Colors.divider, alignItems: "center", justifyContent: "center", marginTop: 1 },
  consentBoxOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  consentText: { flex: 1, fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  link: { color: Colors.info, fontWeight: "700" },
  disclaimer: { fontSize: 12, color: Colors.textLight, lineHeight: 17, marginTop: 14, textAlign: "center" },
  footer: { flexDirection: "row", gap: 10, padding: 16, paddingBottom: Platform.OS === "ios" ? 28 : 16, backgroundColor: Colors.background, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  primaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: Colors.primary, borderRadius: 14, height: 54 },
  primaryBtnText: { color: "#fff", fontSize: 16.5, fontWeight: "800" },
  secondaryBtn: { paddingHorizontal: 22, alignItems: "center", justifyContent: "center", borderRadius: 14, height: 54, backgroundColor: Colors.accent },
  secondaryBtnText: { color: Colors.primary, fontSize: 16, fontWeight: "700" },
  successContainer: { flex: 1 },
  successInner: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, maxWidth: 560, alignSelf: "center" },
  successBadge: { width: 104, height: 104, borderRadius: 52, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center", marginBottom: 22 },
  successTitle: { fontSize: 30, fontWeight: "800", color: "#fff", letterSpacing: -0.6, textAlign: "center" },
  successText: { fontSize: 16, lineHeight: 24, color: "#cfe6ff", textAlign: "center", marginTop: 10 },
  successSteps: { alignSelf: "stretch", marginTop: 24, gap: 10 },
  successStep: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.08)", padding: 12, borderRadius: 14 },
  successNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#b3d9ff", alignItems: "center", justifyContent: "center" },
  successNumText: { fontWeight: "800", color: Colors.primary },
  successStepText: { color: "#fff", fontSize: 15, fontWeight: "600", flex: 1 },
  successCall: { marginTop: 24, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1.5, borderColor: "rgba(255,255,255,0.4)" },
  successCallText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  successHome: { marginTop: 14, backgroundColor: "#fff", paddingVertical: 15, paddingHorizontal: 40, borderRadius: 14 },
  successHomeText: { color: Colors.primary, fontWeight: "800", fontSize: 16 },
  successAgain: { color: "#cfe6ff", marginTop: 16, fontWeight: "600" },
});
