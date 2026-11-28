import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";
import { formatCurrency } from "@/utils/calculations";

interface FinancialBenefitsDetailProps {
  annualIncome: number;
  mortgagePreQualification: number;
  stressTestRate: number;
}

function Bullet({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.bulletContainer}>
      <Text style={styles.bullet}>•</Text>
      <Text style={styles.bulletText}>
        <Text style={styles.bold}>{title}:</Text> {children}
      </Text>
    </View>
  );
}

export default function FinancialBenefitsDetail({
  annualIncome,
  mortgagePreQualification,
  stressTestRate,
}: FinancialBenefitsDetailProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>First-Time Buyer Help in Canada</Text>
      <Text style={styles.paragraph}>
        In Canada, mortgage interest on your own home is not tax-deductible. The real savings for first-time buyers come from these programs:
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Money Back When You Buy</Text>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.label}>Home Buyers&apos; Amount (federal tax credit)</Text>
          <Text style={styles.value}>{formatCurrency(1500)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Ontario land transfer tax refund (up to)</Text>
          <Text style={styles.value}>{formatCurrency(4000)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Toronto land transfer tax rebate (up to)</Text>
          <Text style={styles.value}>{formatCurrency(4475)}</Text>
        </View>
      </View>

      <Bullet title="Home Buyers' Amount">
        Claim $10,000 on your tax return the year you buy, worth $1,500 in federal tax savings.
      </Bullet>
      <Bullet title="Home Buyers' Plan (HBP)">
        Withdraw up to $60,000 from your RRSP tax-free toward your first home ($120,000 for a couple). Repay it over 15 years.
      </Bullet>
      <Bullet title="Principal Residence Exemption">
        When you sell your home, the gain is generally tax-free as long as it was your principal residence for every year you owned it.
      </Bullet>
      <Bullet title="GST/HST New Housing Rebates">
        Buying a newly built home? You may get part of the GST/HST back, and first-time buyers may qualify for the full GST rebate on new homes up to $1 million.
      </Bullet>
      <Bullet title="Home office expenses">
        Only deductible if you are self-employed or your employer signs Form T2200 requiring you to work from home.
      </Bullet>

      <Text style={styles.sectionTitle}>First Home Savings Account (FHSA)</Text>
      <Text style={styles.paragraph}>
        The FHSA is a powerful tool for first-time homebuyers in Canada, and it can be used together with the Home Buyers&apos; Plan:
      </Text>
      <Bullet title="Tax-deductible contributions">
        Contribute up to $8,000 per year (lifetime limit of $40,000; unchanged for 2027) and deduct it from your taxable income. Up to $8,000 of unused room carries forward, allowing up to $16,000 in one year.
      </Bullet>
      <Bullet title="Tax-free growth">Investments grow tax-free within the account.</Bullet>
      <Bullet title="Tax-free withdrawals">Withdraw funds tax-free to buy your first home.</Bullet>
      <Bullet title="Flexibility">
        If you don&apos;t buy a home, transfer the funds to your RRSP without using any RRSP room.
      </Bullet>

      <Text style={styles.sectionTitle}>Mortgage Pre-Qualification</Text>
      <Text style={styles.paragraph}>
        Based on your household income of {formatCurrency(annualIncome)}, your debts and your home costs, you may qualify for a mortgage of approximately:
      </Text>
      <View style={styles.highlightBox}>
        <Text style={styles.highlightText}>{formatCurrency(mortgagePreQualification)}</Text>
      </View>
      <Text style={styles.paragraph}>
        Lenders must qualify you at the stress-test rate of {stressTestRate.toFixed(2)}% (the greater of your rate plus 2% or 5.25%). Housing costs can be up to 39% of gross income (GDS), and housing plus other debts up to 44% (TDS). Your actual amount depends on your credit, the lender and the property.
      </Text>

      <Text style={styles.sectionTitle}>Making the Most of It</Text>
      <Bullet title="Stack your savings">Use an FHSA and the RRSP Home Buyers&apos; Plan together for your down payment.</Bullet>
      <Bullet title="Keep records">Keep your purchase documents to claim the tax credit and land transfer tax refunds.</Bullet>
      <Bullet title="Get advice">Talk with Joe at McLaughlin Financial Group for a plan built around your situation.</Bullet>

      <View style={styles.noteBox}>
        <Text style={styles.noteText}>
          Note: Program amounts reflect current federal and Ontario rules and may change. This information is for education only and is not tax advice.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.navy,
    marginTop: 24,
    marginBottom: 12,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 22,
    color: Colors.secondary,
    marginBottom: 16,
  },
  card: {
    backgroundColor: Colors.navyLight,
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.navy,
    marginBottom: 8,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(10, 36, 99, 0.2)",
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: Colors.secondary,
  },
  value: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.navy,
  },
  bulletContainer: {
    flexDirection: "row",
    marginBottom: 10,
    paddingLeft: 8,
  },
  bullet: {
    fontSize: 16,
    color: Colors.navy,
    marginRight: 8,
    width: 12,
  },
  bulletText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.secondary,
  },
  bold: {
    fontWeight: "600",
    color: Colors.navy,
  },
  highlightBox: {
    backgroundColor: Colors.navy,
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    marginVertical: 16,
  },
  highlightText: {
    fontSize: 24,
    fontWeight: "700",
    color: "white",
  },
  noteBox: {
    backgroundColor: "rgba(10, 36, 99, 0.05)",
    borderRadius: 8,
    padding: 16,
    marginTop: 24,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: Colors.navy,
  },
  noteText: {
    fontSize: 14,
    fontStyle: "italic",
    lineHeight: 20,
    color: Colors.secondary,
  },
});