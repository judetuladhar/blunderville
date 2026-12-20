import { filterVisibleTourSteps, getTourStepsForPath, type TourStep } from '$lib/tour/steps';

class TourStore {
	active = $state(false);
	steps = $state<TourStep[]>([]);
	index = $state(0);

	currentStep = $derived<TourStep | null>(
		this.active && this.index >= 0 && this.index < this.steps.length ? this.steps[this.index] : null
	);

	start(pathname: string): void {
		const raw = getTourStepsForPath(pathname);
		const visible = filterVisibleTourSteps(raw, (selector) => {
			if (typeof document === 'undefined') return false;
			const el = document.querySelector(selector);
			return Boolean(el && el.getClientRects().length > 0);
		});
		if (visible.length === 0) {
			this.close();
			return;
		}
		this.steps = visible;
		this.index = 0;
		this.active = true;
	}

	next(): void {
		if (!this.active) return;
		if (this.index + 1 >= this.steps.length) {
			this.close();
		} else {
			this.index += 1;
		}
	}

	prev(): void {
		if (!this.active) return;
		if (this.index > 0) {
			this.index -= 1;
		}
	}

	goTo(idx: number): void {
		if (!this.active) return;
		if (idx >= 0 && idx < this.steps.length) {
			this.index = idx;
		}
	}

	close(): void {
		this.active = false;
		this.steps = [];
		this.index = 0;
	}
}

export const tour = new TourStore();
