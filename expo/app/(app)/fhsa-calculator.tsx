import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Text, TouchableOpacity, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Colors from "@/constants/colors";
import { DollarSign, Home, Calculator, Info } from "lucide-react-native";
import ToolkitHeader from "@/components/ToolkitHeader";
import { formatCurrency } from "@/utils/calculations";
import { computeIncomeTax, PROVINCIAL_TAX_DATA, getProvinceOptions } from "@/store/taxStore";

const FHSA_ANNUAL_LIMIT = 8000;
const FHSA_LIFETIME_LIMIT = 40000;
const FHSA_MAX_YEARS = 15;

interface YearProjection {
  year: number;
  contribution: number;
  taxSaved: number;
  growth: number;
  balance: number;
  totalRoomUsed: number;
}

export default function FHSACalculatorScreen() {
  const router = useRouter();

  // Input state
  const [age, setAge] = useState(30);
  const [annualIncome, setAnnualIncome] = useState(80000);
  const [yearsUntilPurchase, setYearsUntilPurchase] = useState(4);
  const [plannedAnnualContribution, setPlannedAnnualContribution] = useState(8000);
  const [priorContributions, setPriorContributions] = useState(0);
  const [carriedForwardRoom, setCarriedForwardRoom] = useState(0);
  const [expectedReturn, setExpectedReturn] = useState(4);
  const [province, setProvince] = useState<string>("ON");

  // Calculated results
  const [hasCalculated, setHasCalculated] = useState(false);
  const [projections, setProjections] = useState<YearProjection[]>([]);
  const [totalContributions, setTotalContributions] = useState(0);
  const [totalTaxSavings, setTotalTaxSavings] = useState(0);
  const [totalGrowth, setTotalGrowth] = useState(0);
  const [finalBalance, setFinalBalance] = useState(0);
  const [marginalRate, setMarginalRate] = useState(0);
  const [roomRemainingAfter, setRoomRemainingAfter] = useState(0);

  const provinceData = PROVINCIAL_TAX_DATA[province] ?? PROVINCIAL_TAX_DATA.ON;
  const provinceName = provinceData.name;

  const calculateFHSA = () => {
    const years = Math.min(FHSA_MAX_YEARS, Math.max(1, Math.round(yearsUntilPurchase)));
    const rate = expectedReturn / 100;
    const marginal = computeIncomeTax(Math.max(0, annualIncome), province).marginalRate;

    const rows: YearProjection[] = [];
    let balance = 0;
    let lifetimeUsed = Math.max(0, priorContributions);
    let carry = Math.min(carriedForwardRoom, FHSA_ANNUAL_LIMIT);
    let totalContrib = 0;
    let totalTax = 0;

    for (let year = 1; year <= years; year++) {
      // New room each calendar year, capped by the $40,000 lifetime limit
      const newRoom = Math.min(FHSA_ANNUAL_LIMIT, Math.max(0, FHSA_LIFETIME_LIMIT - lifetimeUsed));
      const roomThisYear = newRoom + (year === 1 ? carry : 0);
      const contribution = Math.min(Math.max(0, plannedAnnualContribution), roomThisYear);
      const taxSaved = contribution * marginal;
      balance = (balance + contribution) * (1 + rate);
      lifetimeUsed += contribution;
      if (year === 1) carry = 0;
      totalContrib += contribution;
      totalTax += taxSaved;
      rows.push({
        year,
        contribution,
        taxSaved,
        growth: balance - totalContrib - (0),
        balance,
        totalRoomUsed: lifetimeUsed,
      });
    }
    // Correct per-year growth after the loop
    let runningContrib = 0;
    let runningBalance = 0;
    for (const row of rows) {
      runningContrib += row.contribution;
      runningBalance = (runningBalance + row.contribution) * (1 + rate);
      row.growth = runningBalance - runningContrib;
      row.balance = runningBalance;
    }

    setProjections(rows);
    setTotalContributions(totalContrib);
    setTotalTaxSavings(totalTax);
    setTotalGrowth(Math.max(0, rows[rows.length - 1]?.balance - totalContrib));
    setFinalBalance(rows[rows.length - 1]?.balance ?? 0);
    setMarginalRate(marginal * 100);
    setRoomRemainingAfter(Math.max(0, FHSA_LIFETIME_LIMIT - (priorContributions + totalContrib)));
    setHasCalculated(true);
  };

  const lifetimeRoomUsed = Math.max(0, priorContributions);
  const noRoomLeft = lifetimeRoomUsed >= FHSA_LIFETIME_LIMIT;
  const ageAtPurchase = age + Math.min(FHSA_MAX_YEARS, Math.max(1, Math.round(yearsUntilPurchase)));
  const hitsAgeLimit = ageAtPurchase >= 71;
  const hitsFifteenYearLimit = yearsUntilPurchase >= FHSA_MAX_YEARS;

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <ToolkitHeader />

        <View style={styles.headerContainer}>
          <Text style={styles.title}>FHSA Calculator</Text>
          <Text style={styles.subtitle}>
            See how the First Home Savings Account builds your down payment and saves tax along the way (2027 limits)
          </Text>
        </View>

        <View style={styles.calculatorContainer}>
          <View style={styles.formContainer}>
            <View style={styles.sectionTitle}>
              <Text style={styles.sectionTitleText}>Your Situation</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Your Age</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={age.toString()}
                  onChangeText={(text) => setAge(Number(text.replace(/[^0-9]/g, "")) || 0)}
                  keyboardType="numeric"
                  placeholder="30"
                />
              </View>
              <Text style={styles.helperText}>
                Must be 18–70 to open an FHSA. The account must close at the end of the year you turn 71.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Years Until Home Purchase</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={yearsUntilPurchase.toString()}
                  onChangeText={(text) => setYearsUntilPurchase(Number(text.replace(/[^0-9]/g, "")) || 0)}
                  keyboardType="numeric"
                  placeholder="4"
                />
              </View>
              <Text style={styles.helperText}>
                Up to 15 years. The FHSA must be used or transferred to an RRSP within 15 years of opening.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Planned Annual Contribution</Text>
              <View style={styles.inputContainer}>
                <DollarSign size={20} color={Colors.navy} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={plannedAnnualContribution.toString()}
                  onChangeText={(text) => setPlannedAnnualContribution(Number(text.replace(/[^0-9]/g, "")))}
                  keyboardType="numeric"
                  placeholder="8,000"
                />
              </View>
              <Text style={styles.helperText}>
                2027 limit: $8,000 per year, $40,000 lifetime. Up to $8,000 of unused room carries forward (max $16,000 in one year).
              </Text>
              {plannedAnnualContribution > FHSA_ANNUAL_LIMIT && !noRoomLeft ? (
                <Text style={styles.warningText}>
                  Over $8,000 only works if you have carry-forward room — otherwise the excess is not deductible.
                </Text>
              ) : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Prior FHSA Contributions (Lifetime)</Text>
              <View style={styles.inputContainer}>
                <DollarSign size={20} color={Colors.navy} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={priorContributions.toString()}
                  onChangeText={(text) => setPriorContributions(Number(text.replace(/[^0-9]/g, "")))}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
              {noRoomLeft ? (
                <Text style={styles.warningText}>
                  You have used the full $40,000 lifetime limit — no further FHSA contributions are possible.
                </Text>
              ) : null}
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Unused Room Carried Forward (Optional)</Text>
              <View style={styles.inputContainer}>
                <DollarSign size={20} color={Colors.navy} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={carriedForwardRoom.toString()}
                  onChangeText={(text) => setCarriedForwardRoom(Number(text.replace(/[^0-9]/g, "")))}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
              <Text style={styles.helperText}>
                If your account is already open and you contributed less than $8,000 last year, enter the difference here.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Expected Annual Return</Text>
              <View style={styles.inputContainer}>
                <TextInput
                  style={styles.input}
                  value={expectedReturn.toString()}
                  onChangeText={(text) => setExpectedReturn(Number(text.replace(/[^0-9]/g, "")) || 0)}
                  keyboardType="numeric"
                  placeholder="4"
                />
                <Text style={styles.percentSign}>%</Text>
              </View>
              <Text style={styles.helperText}>
                Investments grow tax-free inside the FHSA — like a TFSA.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Annual Income</Text>
              <View style={styles.inputContainer}>
                <DollarSign size={20} color={Colors.navy} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={annualIncome.toString()}
                  onChangeText={(text) => setAnnualIncome(Number(text.replace(/[^0-9]/g, "")))}
                  keyboardType="numeric"
                  placeholder="80,000"
                />
              </View>
              <Text style={styles.helperText}>
                Used to estimate your tax savings — FHSA contributions are tax-deductible, like an RRSP.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Province / Territory</Text>
              <View style={styles.provinceRow}>
                {getProvinceOptions().map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setProvince(opt.value)}
                    style={[styles.provinceChip, province === opt.value && styles.provinceChipActive]}
                  >
                    <Text style={[styles.provinceChipText, province === opt.value && styles.provinceChipTextActive]}>{opt.value}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.helperText}>
                {provinceName}
                {province === "QC" ? " — Quebec figures use 2026 rates until Revenu Québec publishes 2027 indexation" : ""}
              </Text>
            </View>

            <TouchableOpacity style={styles.calculateButton} onPress={calculateFHSA} testID="fhsa-calculate-button">
              <Calculator size={20} color="white" style={styles.buttonIcon} />
              <Text style={styles.calculateButtonText}>Calculate My Down Payment</Text>
            </TouchableOpacity>

            {hasCalculated && (
              <View style={styles.resultsContainer}>
                <View style={styles.resultsSummary}>
                  <Text style={styles.resultsSummaryTitle}>Your FHSA Projection</Text>

                  <View style={styles.savingsContainer}>
                    <Text style={styles.savingsLabel}>Projected Balance at Purchase:</Text>
                    <Text style={styles.savingsValue}>{formatCurrency(finalBalance)}</Text>
                  </View>

                  <View style={styles.breakdownRow}>
                    <View style={styles.breakdownItem}>
                      <Text style={styles.breakdownValue}>{formatCurrency(totalContributions)}</Text>
                      <Text style={styles.breakdownDetail}>Contributions</Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={styles.breakdownValue}>{formatCurrency(totalGrowth)}</Text>
                      <Text style={styles.breakdownDetail}>Tax-Free Growth</Text>
                    </View>
                    <View style={styles.breakdownItem}>
                      <Text style={styles.breakdownValue}>{formatCurrency(totalTaxSavings)}</Text>
                      <Text style={styles.breakdownDetail}>Tax Savings</Text>
                    </View>
                  </View>

                  <Text style={styles.infoLine}>
                    Every dollar you withdraw to buy your first home comes out tax-free, and your contributions lowered your
                    income at {marginalRate.toFixed(0)}% marginal rate — roughly {formatCurrency(totalTaxSavings)} back at tax time
                    over the plan.
                  </Text>

                  {(hitsAgeLimit || hitsFifteenYearLimit || roomRemainingAfter > 0) && (
                    <View style={styles.notesContainer}>
                      {hitsAgeLimit ? (
                        <Text style={styles.warningText}>
                          Heads up: at {ageAtPurchase} you would be at or past the age limit — the FHSA must close by the end of
                          the year you turn 71. Funds left in it can move to an RRSP (or RRIF) tax-free without using RRSP room.
                        </Text>
                      ) : null}
                      {hitsFifteenYearLimit ? (
                        <Text style={styles.warningText}>
                          Heads up: the FHSA can only stay open for 15 years. After that, remaining funds move to an RRSP tax-free
                          or must be withdrawn (taxable unless used for a qualifying home).
                        </Text>
                      ) : null}
                      {roomRemainingAfter > 0 ? (
                        <Text style={styles.noteText}>
                          With {formatCurrency(plannedAnnualContribution)} a year you would leave {formatCurrency(roomRemainingAfter)}{" "}
                          of the $40,000 lifetime limit unused. Contributing more earlier (up to $8,000 + carry-forward) grows more
                          tax-free.
                        </Text>
                      ) : null}
                    </View>
                  )}
                </View>

                <View style={styles.detailedResultsContainer}>
                  <Text style={styles.detailedResultsTitle}>Year-by-Year Plan</Text>
                  <View style={styles.table}>
                    <View style={styles.tableHeader}>
                      <Text style={[styles.tableHeaderCell, { flex: 0.8 }]}>Year</Text>
                      <Text style={[styles.tableHeaderCell, { flex: 1.4 }]}>Contribution</Text>
                      <Text style={[styles.tableHeaderCell, { flex: 1.2 }]}>Tax Saved</Text>
                      <Text style={[styles.tableHeaderCell, { flex: 1.6 }]}>Balance</Text>
                    </View>
                    {projections.map((row) => (
                      <View key={`year-${row.year}`} style={styles.tableRow}>
                        <Text style={[styles.tableCell, { flex: 0.8 }]}>
                          {new Date().getFullYear() + row.year - 1}
                        </Text>
                        <Text style={[styles.tableCell, { flex: 1.4 }]}>{formatCurrency(row.contribution)}</Text>
                        <Text style={[styles.tableCell, { flex: 1.2 }]}>{formatCurrency(row.taxSaved)}</Text>
                        <Text style={[styles.tableCellBold, { flex: 1.6 }]}>{formatCurrency(row.balance)}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.infoCard}>
                  <View style={styles.infoCardHeader}>
                    <Info size={18} color={Colors.primary} />
                    <Text style={styles.infoCardTitle}>Good to Know</Text>
                  </View>
                  <Text style={styles.infoCardText}>
                    • You decide each year whether to claim the FHSA deduction or save it for a higher-income year{"\n"}
                    • A qualifying withdrawal for your first home is completely tax-free{"\n"}
                    • Not used for a home? Transfer everything to an RRSP tax-free — it does not use your RRSP room{"\n"}
                    • Room only starts building once the account is open, so open it even if you contribute $0 at first
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        <TouchableOpacity style={styles.backButton} onPress={() => router.push("/calculators")} testID="fhsa-back-button">
          <Home size={18} color={Colors.primary} />
          <Text style={styles.backButtonText}>Back to Calculators</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundAlt,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  headerContainer: {
    alignItems: "center",
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "800" as const,
    color: Colors.primary,
    textAlign: "center",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 22,
  },
  calculatorContainer: {
    paddingHorizontal: 20,
  },
  formContainer: {
    backgroundColor: Colors.background,
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingBottom: 8,
  },
  sectionTitleText: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: Colors.primary,
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: Colors.text,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    backgroundColor: Colors.backgroundAlt,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.text,
  },
  percentSign: {
    fontSize: 16,
    color: Colors.textMuted,
    marginLeft: 6,
  },
  helperText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 6,
    lineHeight: 17,
  },
  warningText: {
    fontSize: 13,
    color: Colors.warning,
    backgroundColor: Colors.warningLight,
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    lineHeight: 18,
  },
  noteText: {
    fontSize: 13,
    color: Colors.textMuted,
    backgroundColor: Colors.backgroundAlt,
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    lineHeight: 18,
  },
  provinceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  provinceChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundAlt,
  },
  provinceChipActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  provinceChipText: {
    fontSize: 13,
    fontWeight: "600" as const,
    color: Colors.text,
  },
  provinceChipTextActive: {
    color: "#fff",
  },
  calculateButton: {
    backgroundColor: Colors.navy,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  calculateButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700" as const,
    marginLeft: 8,
  },
  buttonIcon: {
    marginRight: 4,
  },
  resultsContainer: {
    marginTop: 24,
  },
  resultsSummary: {
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12,
    padding: 16,
  },
  resultsSummaryTitle: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: Colors.primary,
    marginBottom: 12,
  },
  savingsContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  savingsLabel: {
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 4,
  },
  savingsValue: {
    fontSize: 34,
    fontWeight: "800" as const,
    color: Colors.primary,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  breakdownItem: {
    flex: 1,
    alignItems: "center",
  },
  breakdownValue: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: Colors.text,
  },
  breakdownDetail: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    textAlign: "center",
  },
  infoLine: {
    fontSize: 13,
    color: Colors.text,
    lineHeight: 19,
  },
  notesContainer: {},
  detailedResultsContainer: {
    marginTop: 16,
    backgroundColor: Colors.backgroundAlt,
    borderRadius: 12,
    padding: 16,
  },
  detailedResultsTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: Colors.primary,
    marginBottom: 10,
  },
  table: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: Colors.navy,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  tableHeaderCell: {
    fontSize: 11,
    fontWeight: "700" as const,
    color: "#fff",
    textTransform: "uppercase" as const,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  tableCell: {
    fontSize: 13,
    color: Colors.text,
  },
  tableCellBold: {
    fontSize: 13,
    fontWeight: "700" as const,
    color: Colors.text,
  },
  infoCard: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 16,
  },
  infoCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  infoCardTitle: {
    fontSize: 14,
    fontWeight: "700" as const,
    color: Colors.primary,
    marginLeft: 6,
  },
  infoCardText: {
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 20,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    marginHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: Colors.primary,
    marginLeft: 6,
  },
});
