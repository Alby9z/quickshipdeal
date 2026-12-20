/** Réponses types de l'API AliExpress Dropshipping (données de test, aucun produit réel). */
export const PRODUCT_FIXTURE = {
  aliexpress_ds_product_get_response: {
    result: {
      ae_item_base_info_dto: { product_id: 1005001234567890, subject: "Lampe de bureau LED pliable", detail: "<p>Lampe <b>LED</b></p><p>3 modes</p>", category_id: 39050508, currency_code: "EUR", product_status_type: "onSelling" },
      ae_multimedia_info_dto: { image_urls: "https://ae01.alicdn.com/kf/a.jpg;https://ae01.alicdn.com/kf/b.jpg;http://insecure.example/c.jpg" },
      package_info_dto: { gross_weight: "0.450" },
      ae_item_properties: { ae_item_property: [{ attr_name: "Matière", attr_value: "ABS" }] },
      ae_item_sku_info_dtos: {
        ae_item_sku_info_d_t_o: [
          { sku_id: "12000001", sku_attr: "14:193#Blanc;200007763:201336106", offer_sale_price: "9.80", sku_price: "14.00", currency_code: "EUR", sku_available_stock: 120,
            ae_sku_property_dtos: { ae_sku_property_d_t_o: [{ sku_property_id: 14, sku_property_name: "Couleur", sku_property_value: "white", property_value_definition_name: "Blanc", sku_image: "https://ae01.alicdn.com/kf/w.jpg" }, { sku_property_id: 200007763, sku_property_name: "Expédié de", sku_property_value: "Spain" }] } },
          { sku_id: "12000002", sku_attr: "14:175#Noir;200007763:201336106", offer_sale_price: "10.40", currency_code: "EUR", sku_available_stock: 0,
            ae_sku_property_dtos: { ae_sku_property_d_t_o: [{ sku_property_id: 14, sku_property_name: "Couleur", sku_property_value: "black", property_value_definition_name: "Noir" }, { sku_property_id: 200007763, sku_property_name: "Expédié de", sku_property_value: "Spain" }] } },
          { sku_id: "12000003", sku_attr: "14:193#Blanc;200007763:201336100", offer_sale_price: "6.10", currency_code: "EUR", sku_available_stock: 999,
            ae_sku_property_dtos: { ae_sku_property_d_t_o: [{ sku_property_id: 14, sku_property_name: "Couleur", sku_property_value: "white", property_value_definition_name: "Blanc" }, { sku_property_id: 200007763, sku_property_name: "Expédié de", sku_property_value: "China" }] } },
        ],
      },
    },
    rsp_code: 200,
  },
};

export const FREIGHT_FIXTURE = {
  aliexpress_ds_freight_query_response: {
    result: {
      success: true,
      delivery_options: { delivery_option_d_t_o: [
        { code: "CAINIAO_STANDARD", company: "AliExpress Standard", shipping_fee_cent: "4.99", shipping_fee_format: "€4,99", shipping_fee_currency: "EUR", min_delivery_days: 7, max_delivery_days: 15, ship_from_country: "CN" },
        { code: "ES_LOCAL", company: "Correos Express", shipping_fee_cent: "2.50", shipping_fee_currency: "EUR", min_delivery_days: 3, max_delivery_days: 6, ship_from_country: "ES" },
        { code: "FREE_SLOW", company: "Cainiao Super Economy", free_shipping: true, min_delivery_days: 20, max_delivery_days: 35, ship_from_country: "CN" },
      ] },
    },
  },
};
