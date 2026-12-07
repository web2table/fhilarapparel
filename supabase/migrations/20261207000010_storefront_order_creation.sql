alter table public.orders add column if not exists order_notes text;
create or replace function public.create_storefront_order(
 p_order_number text,p_customer_id uuid,p_customer_email text,p_shipping_address jsonb,
 p_shipping_amount numeric,p_payment_method text,p_items jsonb,p_order_notes text default null
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_order_id uuid:=gen_random_uuid(); v_subtotal numeric(12,2):=0; v_total numeric(12,2);
 v_item jsonb; v_variant public.product_variants%rowtype; v_product_name text; v_qty integer;
 v_payment_status text; v_provider text; v_result_items jsonb:='[]'::jsonb;
begin
 if p_customer_id is null or nullif(trim(p_customer_email),'') is null then raise exception 'Customer identity required'; end if;
 if p_order_number is null or p_order_number !~ '^FH-[A-Z0-9-]{8,40}$' then raise exception 'Invalid order reference'; end if;
 if p_shipping_address is null or jsonb_typeof(p_shipping_address)<>'object' then raise exception 'Shipping address required'; end if;
 if p_payment_method not in ('online','cod') then raise exception 'Unsupported payment method'; end if;
 if p_shipping_amount is null or p_shipping_amount<0 or p_shipping_amount>100000 then raise exception 'Invalid shipping fee'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>50 then raise exception 'Invalid order items'; end if;
 if exists(select 1 from (select x->>'variant_id' id from jsonb_array_elements(p_items) x group by x->>'variant_id' having count(*)>1) d) then raise exception 'Duplicate variants are not allowed'; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if coalesce(v_item->>'variant_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then raise exception 'Invalid variant'; end if;
  v_qty:=coalesce((v_item->>'quantity')::integer,0);
  if v_qty<1 or v_qty>20 then raise exception 'Quantity must be between 1 and 20'; end if;
  select pv.* into v_variant from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=(v_item->>'variant_id')::uuid and pv.is_active and p.status='active' for update of pv;
  if not found then raise exception 'Product variant is unavailable'; end if;
  select p.name into v_product_name from public.products p where p.id=v_variant.product_id;
  if v_variant.inventory_quantity<v_qty then raise exception 'Insufficient stock for %',v_product_name; end if;
  v_subtotal:=v_subtotal+(v_variant.price*v_qty);
  v_result_items:=v_result_items||jsonb_build_array(jsonb_build_object('variant_id',v_variant.id,'name',v_product_name,'variant_name',v_variant.name,'sku',v_variant.sku,'unit_price',v_variant.price,'quantity',v_qty,'line_total',v_variant.price*v_qty));
 end loop;
 v_total:=v_subtotal+p_shipping_amount;
 v_payment_status:=case when p_payment_method='online' then 'pending' else 'unpaid' end;
 v_provider:=case when p_payment_method='online' then 'PayMongo' else 'Cash on delivery' end;
 insert into public.orders(id,order_number,customer_id,customer_email,status,payment_status,currency,subtotal,shipping_amount,discount_amount,total_amount,shipping_address,payment_provider,order_notes)
 values(v_order_id,p_order_number,p_customer_id,p_customer_email,'pending',v_payment_status,'PHP',v_subtotal,p_shipping_amount,0,v_total,p_shipping_address,v_provider,nullif(trim(p_order_notes),''));
 for v_item in select value from jsonb_array_elements(v_result_items) loop
  insert into public.order_items(order_id,variant_id,product_name_snapshot,variant_name_snapshot,sku_snapshot,quantity,unit_price,line_total)
  values(v_order_id,(v_item->>'variant_id')::uuid,v_item->>'name',v_item->>'variant_name',v_item->>'sku',(v_item->>'quantity')::integer,(v_item->>'unit_price')::numeric,(v_item->>'line_total')::numeric);
  if p_payment_method='cod' then
   update public.product_variants set inventory_quantity=inventory_quantity-(v_item->>'quantity')::integer,updated_at=now() where id=(v_item->>'variant_id')::uuid and inventory_quantity>=(v_item->>'quantity')::integer;
   if not found then raise exception 'Stock changed while placing order; please retry'; end if;
  end if;
 end loop;
 return jsonb_build_object('order_id',v_order_id,'order_number',p_order_number,'subtotal',v_subtotal,'shipping_amount',p_shipping_amount,'total_amount',v_total,'items',v_result_items,'payment_method',p_payment_method);
end; $$;
revoke all on function public.create_storefront_order(text,uuid,text,jsonb,numeric,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.create_storefront_order(text,uuid,text,jsonb,numeric,text,jsonb,text) to service_role;
