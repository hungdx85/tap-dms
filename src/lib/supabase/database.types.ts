export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      brands: {
        Row: {
          code: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          logo_path: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          logo_path?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          logo_path?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          code: string
          created_at: string
          description: string
          id: string
          image_path: string | null
          is_active: boolean
          name: string
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      dealer_groups: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      dealers: {
        Row: {
          address: string
          code: string
          contact_name: string | null
          created_at: string
          credit_limit: number | null
          dealer_group_id: string | null
          dealer_type: string
          email: string | null
          id: string
          is_active: boolean
          legal_name: string | null
          name: string
          notes: string | null
          payment_term_days: number | null
          phone: string | null
          province: string
          sales_rep_id: string
          tax_code: string | null
          updated_at: string
          ward: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          code?: string
          contact_name?: string | null
          created_at?: string
          credit_limit?: number | null
          dealer_group_id?: string | null
          dealer_type: string
          email?: string | null
          id?: string
          is_active?: boolean
          legal_name?: string | null
          name: string
          notes?: string | null
          payment_term_days?: number | null
          phone?: string | null
          province: string
          sales_rep_id: string
          tax_code?: string | null
          updated_at?: string
          ward?: string | null
        }
        Update: {
          address?: string
          code?: string
          contact_name?: string | null
          created_at?: string
          credit_limit?: number | null
          dealer_group_id?: string | null
          dealer_type?: string
          email?: string | null
          id?: string
          is_active?: boolean
          legal_name?: string | null
          name?: string
          notes?: string | null
          payment_term_days?: number | null
          phone?: string | null
          province?: string
          sales_rep_id?: string
          tax_code?: string | null
          updated_at?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dealers_dealer_group_id_fkey"
            columns: ["dealer_group_id"]
            isOneToOne: false
            referencedRelation: "dealer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dealers_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_balances: {
        Row: {
          available_quantity: number | null
          created_at: string
          id: string
          on_hand_quantity: number
          product_id: string
          reserved_quantity: number
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          available_quantity?: never
          created_at?: string
          id?: string
          on_hand_quantity?: number
          product_id: string
          reserved_quantity?: number
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          available_quantity?: never
          created_at?: string
          id?: string
          on_hand_quantity?: number
          product_id?: string
          reserved_quantity?: number
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      price_approvals: {
        Row: {
          created_at: string
          dealer_id: string
          dealer_name: string
          document_number: string
          id: string
          product_id: string
          product_name: string
          proposed_price: number
          quantity: number
          quotation_item_id: string | null
          reason: string
          requested_at: string
          requested_by: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sales_order_item_id: string | null
          status: string
          system_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dealer_id: string
          dealer_name: string
          document_number: string
          id?: string
          product_id: string
          product_name: string
          proposed_price: number
          quantity: number
          quotation_item_id?: string | null
          reason: string
          requested_at?: string
          requested_by: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_order_item_id?: string | null
          status?: string
          system_price: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          dealer_id?: string
          dealer_name?: string
          document_number?: string
          id?: string
          product_id?: string
          product_name?: string
          proposed_price?: number
          quantity?: number
          quotation_item_id?: string | null
          reason?: string
          requested_at?: string
          requested_by?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_order_item_id?: string | null
          status?: string
          system_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_approvals_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_approvals_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_approvals_quotation_item_id_fkey"
            columns: ["quotation_item_id"]
            isOneToOne: true
            referencedRelation: "quotation_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_approvals_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_approvals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_approvals_sales_order_item_id_fkey"
            columns: ["sales_order_item_id"]
            isOneToOne: true
            referencedRelation: "sales_order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      price_list_items: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          min_quantity: number
          price_list_id: string
          product_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          min_quantity: number
          price_list_id: string
          product_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          min_quantity?: number
          price_list_id?: string
          product_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_list_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_list_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      price_lists: {
        Row: {
          code: string
          created_at: string
          created_by: string
          dealer_group_id: string | null
          dealer_id: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          scope_type: string
          updated_at: string
          valid_from: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          dealer_group_id?: string | null
          dealer_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          scope_type: string
          updated_at?: string
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          dealer_group_id?: string | null
          dealer_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          scope_type?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_lists_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_lists_dealer_group_id_fkey"
            columns: ["dealer_group_id"]
            isOneToOne: false
            referencedRelation: "dealer_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "price_lists_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          object_path: string
          position: number
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          object_path: string
          position: number
          product_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          object_path?: string
          position?: number
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string
          brand_id: string
          category_id: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          model: string
          name: string
          origin: string
          part_number: string
          portal_visible: boolean
          sku: string
          specifications: NonNullable<Json>
          unit: string
          updated_at: string
          warranty_months: number
        }
        ComputedFields: never
        Insert: {
          barcode?: string
          brand_id: string
          category_id: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          model?: string
          name: string
          origin?: string
          part_number?: string
          portal_visible?: boolean
          sku: string
          specifications?: NonNullable<Json>
          unit: string
          updated_at?: string
          warranty_months?: number
        }
        Update: {
          barcode?: string
          brand_id?: string
          category_id?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          model?: string
          name?: string
          origin?: string
          part_number?: string
          portal_visible?: boolean
          sku?: string
          specifications?: NonNullable<Json>
          unit?: string
          updated_at?: string
          warranty_months?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      quotation_items: {
        Row: {
          created_at: string
          document_id: string
          id: string
          line_total: number
          min_quantity: number
          name: string
          price_code: string
          price_list_id: string
          product_id: string
          quantity: number
          revision: number
          sku: string
          subtotal: number
          system_price: number
          unit: string
          unit_price: number
          updated_at: string
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          id?: string
          line_total: number
          min_quantity: number
          name: string
          price_code: string
          price_list_id: string
          product_id: string
          quantity: number
          revision: number
          sku: string
          subtotal: number
          system_price: number
          unit: string
          unit_price: number
          updated_at?: string
          vat_amount: number
          vat_rate: number
        }
        Update: {
          created_at?: string
          document_id?: string
          id?: string
          line_total?: number
          min_quantity?: number
          name?: string
          price_code?: string
          price_list_id?: string
          product_id?: string
          quantity?: number
          revision?: number
          sku?: string
          subtotal?: number
          system_price?: number
          unit?: string
          unit_price?: number
          updated_at?: string
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          accepted_at: string | null
          address: string
          contact: string
          created_at: string
          created_by: string
          dealer_id: string
          dealer_name: string
          document_date: string
          expires_on: string
          grand_total: number
          id: string
          notes: string | null
          number: string
          payment_method: string
          payment_term_days: number
          revision: number
          sales_rep_id: string
          sent_at: string | null
          status: string
          subtotal: number
          updated_at: string
          vat_amount: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          address: string
          contact: string
          created_at?: string
          created_by: string
          dealer_id: string
          dealer_name: string
          document_date: string
          expires_on: string
          grand_total?: number
          id?: string
          notes?: string | null
          number?: string
          payment_method: string
          payment_term_days: number
          revision?: number
          sales_rep_id: string
          sent_at?: string | null
          status?: string
          subtotal?: number
          updated_at?: string
          vat_amount?: number
        }
        Update: {
          accepted_at?: string | null
          address?: string
          contact?: string
          created_at?: string
          created_by?: string
          dealer_id?: string
          dealer_name?: string
          document_date?: string
          expires_on?: string
          grand_total?: number
          id?: string
          notes?: string | null
          number?: string
          payment_method?: string
          payment_term_days?: number
          revision?: number
          sales_rep_id?: string
          sent_at?: string | null
          status?: string
          subtotal?: number
          updated_at?: string
          vat_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_order_items: {
        Row: {
          created_at: string
          document_id: string
          id: string
          line_total: number
          min_quantity: number
          name: string
          price_code: string
          price_list_id: string
          product_id: string
          quantity: number
          revision: number
          sku: string
          source_item_id: string | null
          subtotal: number
          system_price: number
          unit: string
          unit_price: number
          updated_at: string
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          id?: string
          line_total: number
          min_quantity: number
          name: string
          price_code: string
          price_list_id: string
          product_id: string
          quantity: number
          revision: number
          sku: string
          source_item_id?: string | null
          subtotal: number
          system_price: number
          unit: string
          unit_price: number
          updated_at?: string
          vat_amount: number
          vat_rate: number
        }
        Update: {
          created_at?: string
          document_id?: string
          id?: string
          line_total?: number
          min_quantity?: number
          name?: string
          price_code?: string
          price_list_id?: string
          product_id?: string
          quantity?: number
          revision?: number
          sku?: string
          source_item_id?: string | null
          subtotal?: number
          system_price?: number
          unit?: string
          unit_price?: number
          updated_at?: string
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_order_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_price_list_id_fkey"
            columns: ["price_list_id"]
            isOneToOne: false
            referencedRelation: "price_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_items_source_item_id_fkey"
            columns: ["source_item_id"]
            isOneToOne: true
            referencedRelation: "quotation_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_orders: {
        Row: {
          address: string
          confirmed_at: string | null
          contact: string
          created_at: string
          created_by: string
          dealer_id: string
          dealer_name: string
          document_date: string
          grand_total: number
          id: string
          notes: string | null
          number: string
          order_source: string
          payment_method: string
          payment_term_days: number
          quotation_id: string | null
          rejection_reason: string | null
          request_key: string | null
          revision: number
          sales_rep_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          subtotal: number
          updated_at: string
          vat_amount: number
        }
        ComputedFields: never
        Insert: {
          address: string
          confirmed_at?: string | null
          contact: string
          created_at?: string
          created_by: string
          dealer_id: string
          dealer_name: string
          document_date: string
          grand_total?: number
          id?: string
          notes?: string | null
          number?: string
          order_source?: string
          payment_method: string
          payment_term_days: number
          quotation_id?: string | null
          rejection_reason?: string | null
          request_key?: string | null
          revision?: number
          sales_rep_id: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          subtotal?: number
          updated_at?: string
          vat_amount?: number
        }
        Update: {
          address?: string
          confirmed_at?: string | null
          contact?: string
          created_at?: string
          created_by?: string
          dealer_id?: string
          dealer_name?: string
          document_date?: string
          grand_total?: number
          id?: string
          notes?: string | null
          number?: string
          order_source?: string
          payment_method?: string
          payment_term_days?: number
          quotation_id?: string | null
          rejection_reason?: string | null
          request_key?: string | null
          revision?: number
          sales_rep_id?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          subtotal?: number
          updated_at?: string
          vat_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_dealer_id_fkey"
            columns: ["dealer_id"]
            isOneToOne: false
            referencedRelation: "dealers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: true
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sku_counters: {
        Row: {
          brand_id: string
          category_id: string
          created_at: string
          id: string
          last_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          category_id: string
          created_at?: string
          id?: string
          last_number: number
          updated_at?: string
        }
        Update: {
          brand_id?: string
          category_id?: string
          created_at?: string
          id?: string
          last_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sku_counters_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sku_counters_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_document_items: {
        Row: {
          created_at: string
          document_id: string
          id: string
          name: string
          product_id: string
          quantity: number
          reason: string | null
          sku: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          id?: string
          name: string
          product_id: string
          quantity: number
          reason?: string | null
          sku: string
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_id?: string
          id?: string
          name?: string
          product_id?: string
          quantity?: number
          reason?: string | null
          sku?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_document_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "stock_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_document_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_documents: {
        Row: {
          created_at: string
          created_by: string
          document_date: string
          document_type: string
          id: string
          notes: string | null
          number: string
          posted_at: string | null
          posted_by: string | null
          sales_order_id: string | null
          status: string
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          document_date?: string
          document_type: string
          id?: string
          notes?: string | null
          number: string
          posted_at?: string | null
          posted_by?: string | null
          sales_order_id?: string | null
          status?: string
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document_date?: string
          document_type?: string
          id?: string
          notes?: string | null
          number?: string
          posted_at?: string | null
          posted_by?: string | null
          sales_order_id?: string | null
          status?: string
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_documents_posted_by_fkey"
            columns: ["posted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_documents_sales_order_id_fkey"
            columns: ["sales_order_id"]
            isOneToOne: true
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_documents_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          actor: string
          created_at: string
          document_id: string
          id: string
          item_id: string
          movement_type: string
          product_id: string
          quantity_change: number
          resulting_balance: number
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          document_id: string
          id?: string
          item_id: string
          movement_type: string
          product_id: string
          quantity_change: number
          resulting_balance: number
          warehouse_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          document_id?: string
          id?: string
          item_id?: string
          movement_type?: string
          product_id?: string
          quantity_change?: number
          resulting_balance?: number
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "stock_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "stock_document_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_reservations: {
        Row: {
          allocated_quantity: number
          backorder_quantity: number
          confirmed_at: string
          created_at: string
          fulfilled_quantity: number
          id: string
          product_id: string
          released_quantity: number
          requested_quantity: number
          sales_order_id: string
          sales_order_item_id: string
          status: string
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_quantity?: number
          backorder_quantity: number
          confirmed_at: string
          created_at?: string
          fulfilled_quantity?: number
          id?: string
          product_id: string
          released_quantity?: number
          requested_quantity: number
          sales_order_id: string
          sales_order_item_id: string
          status?: string
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          allocated_quantity?: number
          backorder_quantity?: number
          confirmed_at?: string
          created_at?: string
          fulfilled_quantity?: number
          id?: string
          product_id?: string
          released_quantity?: number
          requested_quantity?: number
          sales_order_id?: string
          sales_order_item_id?: string
          status?: string
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_sales_order_id_fkey"
            columns: ["sales_order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_sales_order_item_id_fkey"
            columns: ["sales_order_item_id"]
            isOneToOne: true
            referencedRelation: "sales_order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouses: {
        Row: {
          address: string
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          address?: string
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      business_summary: {
        Args: { date_from: string; date_to: string }
        Returns: Json
      }
      dealer_access: { Args: { op: string; payload: Json }; Returns: Json }
      portal_action: { Args: { op: string; payload: Json }; Returns: Json }
      portal_identity: { Args: Record<PropertyKey, never>; Returns: string }
      preview_identity: { Args: Record<PropertyKey, never>; Returns: Json }
      preview_role: { Args: Record<PropertyKey, never>; Returns: string }
      preview_store: {
        Args: {
          ciphertext?: string
          next_proof?: string
          op: string
          owner_id?: string
          proof: string
        }
        Returns: string
      }
      review_online_order: {
        Args: { op: string; payload: Json }
        Returns: string
      }
      sales_action: { Args: { op: string; payload: Json }; Returns: Json }
      save_product_gallery: {
        Args: { cover: string; item: string; paths: string[] }
        Returns: undefined
      }
      stock_action: { Args: { op: string; payload: Json }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
