"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "./api";

type State<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

const INITIAL = { data: null, error: null, loading: true };

// loader ต้องห่อด้วย useCallback — loader ที่เปลี่ยนคือสัญญาณว่าให้โหลดข้อมูลชุดใหม่
export function useAsync<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<State<T>>(INITIAL);
  const [request, setRequest] = useState({ loader, attempt: 0 });

  if (request.loader !== loader) {
    setRequest({ loader, attempt: 0 });
    setState(INITIAL);
  }

  useEffect(() => {
    let active = true;

    request
      .loader()
      .then((data) => {
        if (active) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          data: null,
          error: error instanceof ApiError ? error.message : "เกิดข้อผิดพลาดที่ไม่คาดคิด",
          loading: false,
        });
      });

    // กันกรณี unmount หรือมีคำขอใหม่ก่อนข้อมูลชุดเดิมจะมาถึง
    return () => {
      active = false;
    };
  }, [request]);

  const reload = useCallback(() => {
    setState(INITIAL);
    setRequest((prev) => ({ ...prev, attempt: prev.attempt + 1 }));
  }, []);

  return { ...state, reload };
}
