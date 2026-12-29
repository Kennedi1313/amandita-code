import axios from "axios";
import { useEffect, useState } from "react";
import { getStoreConfig, getUrl } from "../services/client";

// Images fetched with a bearer token must always go to our own API.
export default function useApiImage(src, revision = 0) {
  const [image, setImage] = useState(null);
  const local = src?.startsWith("blob:");
  useEffect(() => {
    if (!src || local || !src.startsWith(`${getUrl()}/api/v1/`)) return;
    const controller = new AbortController();
    let objectUrl;
    axios
      .get(src, {
        ...getStoreConfig(),
        responseType: "blob",
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (controller.signal.aborted || !data.type.startsWith("image/")) return;
        objectUrl = URL.createObjectURL(data);
        setImage({ src, objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setImage(null);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, local, revision]);

  if (local) return src;
  return image && image.src === src ? image.objectUrl : undefined;
}
