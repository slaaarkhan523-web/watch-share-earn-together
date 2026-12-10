CREATE OR REPLACE FUNCTION public.review_cash_withdrawal(p_id uuid, p_decision text, p_reason text DEFAULT '')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin uuid:=auth.uid(); v_request public.withdraw_requests%rowtype; v_title text; v_body text; v_coins boolean;
BEGIN
  IF v_admin IS NULL OR NOT public.has_role(v_admin,'admin') THEN RAISE EXCEPTION 'Withdrawal admin access required'; END IF;
  IF p_decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  SELECT * INTO v_request FROM public.withdraw_requests WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR v_request.status NOT IN ('pending','waiting_approval') THEN RAISE EXCEPTION 'This withdrawal cannot be reviewed'; END IF;
  v_coins := v_request.usd_amount<=0 AND v_request.coins_amount>0;
  IF NOT v_coins AND v_request.usd_amount<=0 THEN RAISE EXCEPTION 'This withdrawal cannot be reviewed'; END IF;
  IF p_decision='approved' AND NOT v_coins THEN
    UPDATE public.profiles SET cash_balance_usd=cash_balance_usd-v_request.usd_amount WHERE id=v_request.user_id AND cash_balance_usd>=v_request.usd_amount;
    IF NOT FOUND THEN RAISE EXCEPTION 'The user no longer has enough cash balance'; END IF;
  END IF;
  IF p_decision='rejected' AND v_coins THEN
    UPDATE public.profiles SET coins_balance=coins_balance+v_request.coins_amount WHERE id=v_request.user_id;
    INSERT INTO public.coin_transactions(user_id,amount,type,description) VALUES(v_request.user_id,v_request.coins_amount,'withdraw_refund','Withdrawal rejected, coins returned');
  END IF;
  UPDATE public.withdraw_requests SET status=p_decision,approved_at=CASE WHEN p_decision='approved' THEN now() ELSE approved_at END,
    rejection_reason=CASE WHEN p_decision='rejected' THEN coalesce(nullif(trim(p_reason),''),'Rejected by admin') ELSE NULL END WHERE id=p_id;
  v_title:=CASE WHEN p_decision='approved' THEN 'Withdrawal approved' ELSE 'Withdrawal rejected' END;
  v_body:=CASE WHEN p_decision='approved' THEN 'Your withdrawal has been approved.' WHEN v_coins THEN 'Your coins have been returned to your wallet.' ELSE 'Your held amount is available again.' END;
  INSERT INTO public.notifications(user_id,type,title,body) VALUES(v_request.user_id,'withdraw',v_title,v_body);
  RETURN true;
END $$;