/**
 * /umrah: plan an ʿumrah from London, public, no sign-in.
 *
 * It books nothing and fetches no prices. It builds the Skyscanner, hotel and
 * train searches for the dates you choose; you write in the prices you find,
 * and the trip adds itself up. The plan lives in this browser, and a link can
 * carry it to someone else (see UmrahPlanner).
 */
import UmrahPlanner from "@/components/umrah/UmrahPlanner";

export default function UmrahPage() {
  return <UmrahPlanner />;
}
