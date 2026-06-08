--
-- PostgreSQL database dump
--

\restrict RAS4GrRit2kEplIVdZMHBUL7PmqlrEFJV4fsNXHz3wCsn8B7yrT6hUQctwOBimn

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'SQL_ASCII';
SET standard_conforming_strings = off;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET escape_string_warning = off;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    plan,
    credits_used,
    onboarding_completed,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    'free',
    0,
    false,
    now(),
    now()
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      updated_at = now();

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'handle_new_user failed for user %: %', NEW.id, SQLERRM;
    RAISE;
END;
$$;


--
-- Name: has_active_subscription(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_active_subscription(user_uuid uuid, check_env text DEFAULT 'live'::text) RETURNS boolean
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.subscriptions
    where user_id = user_uuid
    and environment = check_env
    and (
      (status in ('active', 'trialing') and (current_period_end is null or current_period_end > now()))
      or (status = 'canceled' and current_period_end > now())
    )
  );
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: validate_message_feedback(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_message_feedback() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.feedback IS NOT NULL AND NEW.feedback NOT IN ('up', 'down') THEN
    RAISE EXCEPTION 'feedback must be up, down, or null';
  END IF;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chatbot_id uuid NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    phone text,
    requested_at timestamp with time zone NOT NULL,
    notes text,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chatbots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chatbots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    welcome_message text DEFAULT 'Hi! How can I help you today?'::text NOT NULL,
    faq_data text DEFAULT ''::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    appearance jsonb DEFAULT jsonb_build_object('primary_color', '#f97316', 'theme', 'light', 'position', 'bottom-right', 'header_text', '') NOT NULL,
    source_url text,
    last_crawled_at timestamp with time zone,
    crawl_status text DEFAULT 'idle'::text NOT NULL,
    lead_fields jsonb DEFAULT jsonb_build_array(jsonb_build_object('key', 'name', 'label', 'Full Name', 'enabled', true, 'required', true), jsonb_build_object('key', 'email', 'label', 'Email Address', 'enabled', true, 'required', true), jsonb_build_object('key', 'phone', 'label', 'Phone Number', 'enabled', true, 'required', false)) NOT NULL,
    credits_used integer DEFAULT 0 NOT NULL,
    credits_reset_at timestamp with time zone DEFAULT date_trunc('month'::text, now()) NOT NULL,
    allowed_domains text[] DEFAULT '{}'::text[] NOT NULL,
    qualification_questions jsonb DEFAULT '[]'::jsonb NOT NULL,
    booking_enabled boolean DEFAULT false NOT NULL,
    qa_pairs jsonb DEFAULT '[]'::jsonb NOT NULL,
    system_prompt text DEFAULT ''::text NOT NULL,
    persona text DEFAULT 'residential_solar'::text NOT NULL
);


--
-- Name: knowledge_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.knowledge_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chatbot_id uuid NOT NULL,
    user_id uuid NOT NULL,
    file_name text NOT NULL,
    file_size integer DEFAULT 0 NOT NULL,
    mime_type text DEFAULT 'application/octet-stream'::text NOT NULL,
    storage_path text NOT NULL,
    extracted_text text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chatbot_id uuid NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    phone text,
    unanswered_question text,
    needs_followup boolean DEFAULT false NOT NULL,
    status text DEFAULT 'new'::text NOT NULL,
    extras jsonb DEFAULT '{}'::jsonb NOT NULL,
    qualification_answers jsonb DEFAULT '{}'::jsonb NOT NULL,
    score integer DEFAULT 0 NOT NULL
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chatbot_id uuid NOT NULL,
    question text NOT NULL,
    answer text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    visitor_id text,
    visitor_name text,
    visitor_email text,
    feedback text,
    owner_note text
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text NOT NULL,
    plan text DEFAULT 'free'::text NOT NULL,
    credits_used integer DEFAULT 0 NOT NULL,
    trial_start_date timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    full_name text,
    phone text,
    location text,
    business_name text,
    business_type text,
    website_url text,
    heard_from text,
    onboarded_at timestamp with time zone,
    onboarding_completed boolean DEFAULT false NOT NULL,
    job_title text,
    country text,
    team_size text
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chatbot_id uuid NOT NULL,
    ip_hash text NOT NULL,
    bucket_start timestamp with time zone NOT NULL,
    request_count integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    paddle_subscription_id text NOT NULL,
    paddle_customer_id text NOT NULL,
    product_id text NOT NULL,
    price_id text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    current_period_start timestamp with time zone,
    current_period_end timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false,
    environment text DEFAULT 'sandbox'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    paddle_transaction_id text NOT NULL,
    paddle_customer_id text,
    paddle_subscription_id text,
    description text,
    amount_cents integer DEFAULT 0 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    status text DEFAULT 'completed'::text NOT NULL,
    environment text DEFAULT 'sandbox'::text NOT NULL,
    invoice_url text,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: chatbots chatbots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chatbots
    ADD CONSTRAINT chatbots_pkey PRIMARY KEY (id);


--
-- Name: knowledge_sources knowledge_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: subscriptions subscriptions_paddle_subscription_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_paddle_subscription_id_key UNIQUE (paddle_subscription_id);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: transactions transactions_paddle_transaction_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_paddle_transaction_id_key UNIQUE (paddle_transaction_id);


--
-- Name: transactions transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);


--
-- Name: chatbots_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX chatbots_user_id_idx ON public.chatbots USING btree (user_id);


--
-- Name: idx_appointments_chatbot_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_chatbot_id ON public.appointments USING btree (chatbot_id);


--
-- Name: idx_appointments_requested_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_requested_at ON public.appointments USING btree (requested_at);


--
-- Name: idx_knowledge_sources_chatbot_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_sources_chatbot_id ON public.knowledge_sources USING btree (chatbot_id);


--
-- Name: idx_knowledge_sources_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_knowledge_sources_user_id ON public.knowledge_sources USING btree (user_id);


--
-- Name: idx_leads_chatbot_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_chatbot_id ON public.leads USING btree (chatbot_id);


--
-- Name: idx_leads_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leads_created_at ON public.leads USING btree (created_at DESC);


--
-- Name: idx_messages_visitor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_visitor_id ON public.messages USING btree (chatbot_id, visitor_id, created_at DESC);


--
-- Name: idx_subscriptions_paddle_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subscriptions_paddle_id ON public.subscriptions USING btree (paddle_subscription_id);


--
-- Name: idx_subscriptions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subscriptions_user_id ON public.subscriptions USING btree (user_id);


--
-- Name: idx_transactions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_transactions_user ON public.transactions USING btree (user_id, environment, occurred_at DESC);


--
-- Name: rate_limits_bucket_start_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rate_limits_bucket_start_idx ON public.rate_limits USING btree (bucket_start);


--
-- Name: rate_limits_unique_bucket; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX rate_limits_unique_bucket ON public.rate_limits USING btree (chatbot_id, ip_hash, bucket_start);


--
-- Name: appointments appointments_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER appointments_set_updated_at BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: chatbots chatbots_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER chatbots_updated_at BEFORE UPDATE ON public.chatbots FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: knowledge_sources knowledge_sources_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER knowledge_sources_updated_at BEFORE UPDATE ON public.knowledge_sources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: messages messages_validate_feedback; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER messages_validate_feedback BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_message_feedback();


--
-- Name: profiles profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: subscriptions set_subscriptions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: appointments appointments_chatbot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_chatbot_id_fkey FOREIGN KEY (chatbot_id) REFERENCES public.chatbots(id) ON DELETE CASCADE;


--
-- Name: chatbots chatbots_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chatbots
    ADD CONSTRAINT chatbots_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: knowledge_sources knowledge_sources_chatbot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.knowledge_sources
    ADD CONSTRAINT knowledge_sources_chatbot_id_fkey FOREIGN KEY (chatbot_id) REFERENCES public.chatbots(id) ON DELETE CASCADE;


--
-- Name: leads leads_chatbot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_chatbot_id_fkey FOREIGN KEY (chatbot_id) REFERENCES public.chatbots(id) ON DELETE CASCADE;


--
-- Name: messages messages_chatbot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_chatbot_id_fkey FOREIGN KEY (chatbot_id) REFERENCES public.chatbots(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: rate_limits rate_limits_chatbot_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_chatbot_id_fkey FOREIGN KEY (chatbot_id) REFERENCES public.chatbots(id) ON DELETE CASCADE;


--
-- Name: subscriptions subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: transactions transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: appointments Anyone can book appointment for active chatbot; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can book appointment for active chatbot" ON public.appointments FOR INSERT TO authenticated, anon WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = appointments.chatbot_id) AND (c.is_active = true)))));


--
-- Name: leads Anyone can submit lead for active chatbot; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can submit lead for active chatbot" ON public.leads FOR INSERT TO authenticated, anon WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = leads.chatbot_id) AND (c.is_active = true)))));


--
-- Name: appointments Owners delete appointments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete appointments" ON public.appointments FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = appointments.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: knowledge_sources Owners delete own knowledge sources; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete own knowledge sources" ON public.knowledge_sources FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: knowledge_sources Owners insert own knowledge sources; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners insert own knowledge sources" ON public.knowledge_sources FOR INSERT WITH CHECK (((auth.uid() = user_id) AND (EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = knowledge_sources.chatbot_id) AND (c.user_id = auth.uid()))))));


--
-- Name: appointments Owners update appointments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update appointments" ON public.appointments FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = appointments.chatbot_id) AND (c.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = appointments.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: leads Owners update leads of own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update leads of own chatbots" ON public.leads FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = leads.chatbot_id) AND (c.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = leads.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: messages Owners update messages of own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update messages of own chatbots" ON public.messages FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = messages.chatbot_id) AND (c.user_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = messages.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: knowledge_sources Owners update own knowledge sources; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update own knowledge sources" ON public.knowledge_sources FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: appointments Owners view appointments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners view appointments" ON public.appointments FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = appointments.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: knowledge_sources Owners view own knowledge sources; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners view own knowledge sources" ON public.knowledge_sources FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: rate_limits Owners view own rate limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners view own rate limits" ON public.rate_limits FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = rate_limits.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: subscriptions Service role can manage subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can manage subscriptions" ON public.subscriptions USING ((auth.role() = 'service_role'::text));


--
-- Name: transactions Service role manages transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role manages transactions" ON public.transactions USING ((auth.role() = 'service_role'::text));


--
-- Name: profiles Users can delete own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own profile" ON public.profiles FOR DELETE USING ((auth.uid() = id));


--
-- Name: profiles Users can insert own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK ((auth.uid() = id));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING ((auth.uid() = id));


--
-- Name: profiles Users can view own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING ((auth.uid() = id));


--
-- Name: subscriptions Users can view own subscription; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view own subscription" ON public.subscriptions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: leads Users delete leads of own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete leads of own chatbots" ON public.leads FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = leads.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: chatbots Users delete own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own chatbots" ON public.chatbots FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: chatbots Users insert own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own chatbots" ON public.chatbots FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: chatbots Users update own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own chatbots" ON public.chatbots FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: leads Users view leads of own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view leads of own chatbots" ON public.leads FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = leads.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: messages Users view messages of own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view messages of own chatbots" ON public.messages FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.chatbots c
  WHERE ((c.id = messages.chatbot_id) AND (c.user_id = auth.uid())))));


--
-- Name: chatbots Users view own chatbots; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view own chatbots" ON public.chatbots FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: transactions Users view own transactions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users view own transactions" ON public.transactions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: appointments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

--
-- Name: chatbots; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chatbots ENABLE ROW LEVEL SECURITY;

--
-- Name: knowledge_sources; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: leads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: transactions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict RAS4GrRit2kEplIVdZMHBUL7PmqlrEFJV4fsNXHz3wCsn8B7yrT6hUQctwOBimn

