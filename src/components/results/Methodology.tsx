import Card from '../ui/Card.tsx'

export default function Methodology() {
  return (
    <Card className="bg-muted-surface/60">
      <h2 className="text-base font-semibold text-fg">How we calculated this</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
        <li>BMR uses the Mifflin-St Jeor equation.</li>
        <li>TDEE applies standard activity multipliers (1.2 to 1.9) to your BMR.</li>
        <li>Timelines assume roughly 3,500 kcal per pound of body weight change.</li>
        <li>
          Macros follow general sports-nutrition guidelines: protein by body
          weight, fat at a moderate level, and carbs from remaining calories.
        </li>
      </ul>
      <p className="mt-4 text-sm font-medium text-fg-secondary">
        This is general guidance and is not medical advice.
      </p>
    </Card>
  )
}
