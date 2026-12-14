import { defineAsyncComponent } from "vue";
import CallToActionWithImage from "./call-to-action-with-image.vue";
import CallToAction from "./call-to-action.vue";
import DemoProductList from "./demo-product-list.vue";
import FavoriteProducts from "./favorite-products.vue";
import Features from "./features.vue";
import ImageBlock from "./image-block.vue";
import Login from "./login.vue";
import PageBreadcrumbs from "./page-breadcrumbs.vue";
import PageHeading from "./page-heading.vue";
import ProductInfo from "./product-info.vue";
import PromoText from "./promo-text.vue";
import RecommendedProductsSection from "./recommended-products-section.vue";
import RecommendedProducts from "./recommended-products.vue";
import RelatedProductsSection from "./related-products-section.vue";
import RelatedProducts from "./related-products.vue";
import SubscribeForm from "./subscribe-form.vue";
import TextBlock from "./text-block.vue";
import TitleBlock from "./title-block.vue";
import type { Component } from "vue";

export { default as PageBuilderPage } from "./page-builder-page.vue";
export { default as PageBuilderSection } from "./page-builder-section.vue";
export { default as PageBuilderSections } from "./page-builder-sections.vue";
export { default as PageTemplate } from "./page-template.vue";

const Slider = defineAsyncComponent(() => import("./slider.vue"));
const ImageCarousel = defineAsyncComponent(() => import("./image-carousel.vue"));
const ProductsBlock = defineAsyncComponent(() => import("./products-block.vue"));
const ProductsCarousel = defineAsyncComponent(() => import("./products-carousel.vue"));
const Category = defineAsyncComponent(() => import("./../../catalog/components/category.vue"));

/** These fetch their own data for the product; the same types among template blocks get their lists from the host. */
export const productTemplateSections: { [key: string]: Component } = {
  "recommended-products": RecommendedProductsSection,
  "related-products": RelatedProductsSection,
};
export const templateBlocks: { [key: string]: Component } = {
  breadcrumbs: PageBreadcrumbs,
  "call-to-action-with-image": CallToActionWithImage,
  "call-to-action": CallToAction,
  "demo-product-list": DemoProductList,
  "favorite-products": FavoriteProducts,
  features: Features,
  "image-block": ImageBlock,
  "image-carousel": ImageCarousel,
  login: Login,
  "page-heading": PageHeading,
  "product-info": ProductInfo,
  products: ProductsBlock,
  "products-carousel": ProductsCarousel,
  "promo-text": PromoText,
  slider: Slider,
  "recommended-products": RecommendedProducts,
  "related-products": RelatedProducts,
  "subscribe-form": SubscribeForm,
  "text-block": TextBlock,
  "title-block": TitleBlock,
  category: Category,
  "predefined-product-list": ProductsBlock,
};
