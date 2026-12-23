import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./CustomerFeedback.module.css";

const sampleTestimonials = [
  {
    name: "Sample Rental Customer", role: "Car Rental",
    quote: "The rental process was simple, and the vehicle was comfortable for our family trip.",
  },
  {
    name: "Sample Tourism Customer", role: "Private Tour",
    quote: "Our journey through the hill country was relaxing. The transport arrangements made it easy to explore Sri Lanka.",
  },
  {
    name: "Sample Wedding Customer", role: "Wedding Hire",
    quote: "The wedding vehicle added a beautiful touch to our special day. The arrangements were smooth from start to finish.",
  },
];

type Testimonial = { name: string; role: string; quote: string };

export function CustomerFeedback({ feedback }: { feedback: Testimonial[] }) {
  const testimonials = feedback.length ? feedback : sampleTestimonials;

  return <section className={styles.feedback} aria-labelledby="ga-feedback-preview-title">
  <div className={styles.feedbackInner}>
    <header className={styles.feedbackHeader}>
      <h2 id="ga-feedback-preview-title">Travelers<br /> who trust<br /> <span>GA Tours</span></h2>
      <div>
        <p>From private rentals to family tours and special occasions, GA Tours aims to make every journey comfortable and memorable.</p>
        {feedback.length === 0 && <p className={styles.sampleLabel}>Sample testimonials</p>}
        <Link href="/feedback" className={styles.feedbackLink}>Leave a review <ArrowRight aria-hidden="true" /></Link>
      </div>
    </header>
    <div>
      {testimonials.map(({ name, role, quote }) => <figure key={name} className={styles.testimonial}>
        <figcaption><strong>{name}</strong><span>{role}</span></figcaption>
        <blockquote>&ldquo;{quote}&rdquo;</blockquote>
      </figure>)}
    </div>
  </div>
</section>;
}
