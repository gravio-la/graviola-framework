import type { Meta, StoryObj } from "@storybook/react";
import { SemanticList } from "@graviola/edb-virtualized-components";
import { withGeoSampleData } from "../../../.storybook/decorators/withGeoSampleData";

const meta: Meta<typeof SemanticList> = {
  title: "Packages/VirtualizedComponents/SemanticList",
  component: SemanticList,
  decorators: [withGeoSampleData],
  tags: ["package-story"],
};

export default meta;
type Story = StoryObj<typeof SemanticList>;

/**
 * Starts paginated against the local Oxigraph store (`pageSize: 5`).
 * As soon as a quick-filter query narrows results to `<= pageSize`, subsequent
 * refinements filter locally on `primaryFields` (`label` + `description`) with
 * zero additional store queries.
 */
export const Default: Story = {
  args: {
    typeName: "City",
    pageSize: 5,
    searchPlaceholder: "Quick filter cities by name or description…",
  },
};

/**
 * Infinite-scroll list backed by `useAdaptiveInfiniteSearch`.
 */
export const InfiniteScroll: Story = {
  args: {
    typeName: "Place",
    mode: "infinite",
    pageSize: 5,
    height: 420,
    searchPlaceholder: "Quick filter places…",
  },
};
