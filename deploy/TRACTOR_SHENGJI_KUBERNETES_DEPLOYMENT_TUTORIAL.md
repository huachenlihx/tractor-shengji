# Tractor 升级 — Kubernetes Deployment, Service, and PDB Tutorial

**Source:** the attached `k8s.yaml`. This guide explains how to generate starter manifests with `mk kubectl --` (or standard `kubectl`), how to add the advanced configuration from the attachment, and how to validate, deploy, and test the result.

> **Important:** The source file's image `registry.example.com/tractor-shengji:1.0.0` is a placeholder. Replace it with a real image accessible from your Kubernetes cluster. The example `huachenlihx/tractor-shengji:1.0.0` below is illustrative, **not a claim that the image exists**.

## 1. Understand the attached manifest

Your attached YAML has **three documents** separated by `---`:

| Kind | Name | Important configuration |
| --- | --- | --- |
| `Deployment` | `tractor-shengji` | 3 replicas, RollingUpdate, probes, resource limits, non-root security, node-spread preference |
| `Service` | `tractor-shengji` | ClusterIP-style Service, port 80 → named container port `http` (8080) |
| `PodDisruptionBudget` | `tractor-shengji` | `minAvailable: 2` during voluntary disruptions |

The manifest has **no `metadata.namespace`**. Without `-n`, kubectl uses your current context's namespace (often `default`). The commands below show how to use a dedicated namespace consistently.

## 2. Select Minikube and create a namespace (optional)

With your `mk` wrapper, select the `local-k8s` profile explicitly:

```bash
mk -p local-k8s status
mk -p local-k8s kubectl -- get nodes
```

For a dedicated namespace:

```bash
mk -p local-k8s kubectl -- create namespace tractor-shengji \
  --dry-run=client -o yaml > namespace.yaml

mk -p local-k8s kubectl -- apply -f namespace.yaml
```

For the rest of this guide, set a shell helper in your terminal to shorten commands **if your `mk` wrapper supports the syntax shown above**:

```bash
# Optional shell function — used only in this terminal session.
k() { mk -p local-k8s kubectl -- "$@"; }

NS=tractor-shengji
```

All `k` commands below are equivalent to `mk -p local-k8s kubectl -- ...`. To use standard Kubernetes instead, replace `k` with `kubectl`. If you want to use `default`, set `NS=default` and skip namespace creation.

## 3. Generate the basic Deployment

The `--dry-run=client` flag writes YAML instead of creating objects in the cluster. The `-o yaml` option controls the output format.

```bash
k create deployment tractor-shengji \
  --image=huachenlihx/tractor-shengji:1.0.0 \
  --replicas=3 \
  --port=8080 \
  -n "$NS" \
  --dry-run=client \
  -o yaml > deployment-generated.yaml
```

**Without the helper**, the same command is:

```bash
mk -p local-k8s kubectl -- create deployment tractor-shengji \
  --image=huachenlihx/tractor-shengji:1.0.0 \
  --replicas=3 \
  --port=8080 \
  -n tractor-shengji \
  --dry-run=client -o yaml > deployment-generated.yaml
```

You get a basic manifest containing a selector, 3 replicas, a pod template, a container image, and container port 8080. **It will not include the advanced settings from your attachment**; add those in Section 6.

## 4. Generate the Service

Because the Deployment exists only as a local file at this point, `kubectl expose -f` can read the file directly:

```bash
k expose -f deployment-generated.yaml \
  --name=tractor-shengji \
  --type=ClusterIP \
  --port=80 \
  --target-port=8080 \
  -n "$NS" \
  --dry-run=client -o yaml > service-generated.yaml
```

Your **attached** Service uses `targetPort: http` rather than `8080`. To match it exactly, first edit the Deployment's container port:

```yaml
ports:
  - name: http
    containerPort: 8080
```

Then edit the Service's port to:

```yaml
ports:
  - name: http
    port: 80
    targetPort: http
```

Both numeric and named `targetPort` forms are valid. The named form is convenient if you later change the container's listening port while keeping its port name `http`.

## 5. Generate the PodDisruptionBudget

```bash
k create poddisruptionbudget tractor-shengji \
  --selector=app=tractor-shengji \
  --min-available=2 \
  -n "$NS" \
  --dry-run=client -o yaml > pdb-generated.yaml
```

This protects the desired number of available replicas during **voluntary** pod evictions. It does **not** guarantee uptime in an unexpected node failure, and it does not replace readiness probes or a rolling-update strategy.

## 6. Add the advanced fields from `k8s.yaml`

Edit `deployment-generated.yaml` so its Deployment configuration matches the source attachment. You can use this complete example; replace the image with your actual published image:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tractor-shengji
  namespace: tractor-shengji
  labels:
    app: tractor-shengji
spec:
  replicas: 3
  revisionHistoryLimit: 5
  minReadySeconds: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: tractor-shengji
  template:
    metadata:
      labels:
        app: tractor-shengji
    spec:
      terminationGracePeriodSeconds: 30
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector:
            matchLabels:
              app: tractor-shengji
      containers:
        - name: web
          image: huachenlihx/tractor-shengji:1.0.0 # Replace with an existing image
          env:
            - name: NGINX_PORT
              value: "8080"
          ports:
            - name: http
              containerPort: 8080
          readinessProbe:
            httpGet:
              path: /healthz
              port: http
            initialDelaySeconds: 2
            periodSeconds: 5
            failureThreshold: 2
          livenessProbe:
            httpGet:
              path: /healthz
              port: http
            initialDelaySeconds: 10
            periodSeconds: 10
          lifecycle:
            preStop:
              exec:
                command: ["sleep", "10"]
          resources:
            requests:
              cpu: 20m
              memory: 32Mi
            limits:
              cpu: 200m
              memory: 64Mi
          securityContext:
            allowPrivilegeEscalation: false
            runAsNonRoot: true
            capabilities:
              drop: ["ALL"]
```

**Meaning of the advanced fields**

| Field | Value in attachment | Why it matters |
| --- | --- | --- |
| `replicas` | `3` | Desired number of pods |
| `revisionHistoryLimit` | `5` | Retains old ReplicaSets for rollback |
| `minReadySeconds` | `5` | Pod must remain ready for 5s to count as available |
| `maxSurge` | `1` | Allows up to one extra pod during rolling replacement |
| `maxUnavailable` | `0` | Keeps desired availability during rolling updates, subject to actual readiness/capacity |
| `topologySpreadConstraints` | `ScheduleAnyway` | Prefers node distribution; does not require separate nodes |
| `NGINX_PORT` | `8080` | Must match the port the Nginx process listens on |
| `readinessProbe` | `/healthz` | Stops routing Service traffic to pods that fail readiness |
| `livenessProbe` | `/healthz` | Restarts a container after repeated failures |
| `preStop` | `sleep 10` | Provides time for traffic to drain during termination |
| `resources` | CPU `20m`/`200m`; RAM `32Mi`/`64Mi` | Requests/limits |
| `securityContext` | Non-root, no added capabilities | Container hardening |

**Prerequisites to verify:** Your Nginx image must actually serve **`/healthz` with HTTP 200 on port 8080**, run as a non-root user under the restricted security context, and provide an executable `sleep`. A failing readiness probe can prevent a rollout from completing. Three replicas on a single-node Minikube cluster do not provide node-level fault tolerance.

## 7. Final Service and PDB manifests

`service-generated.yaml` (adjust to use the named port):

```yaml
apiVersion: v1
kind: Service
metadata:
  name: tractor-shengji
  namespace: tractor-shengji
spec:
  selector:
    app: tractor-shengji
  ports:
    - name: http
      port: 80
      targetPort: http
```

`pdb-generated.yaml`:

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: tractor-shengji
  namespace: tractor-shengji
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: tractor-shengji
```

You can leave the resources in **three separate YAML files** or combine them into a single `deployment.yaml` with `---` separators, as in the uploaded file. If you use an explicit namespace in the files, do not mix it with a different `-n` value at apply time.

To create a combined file:

```bash
{
  cat deployment-generated.yaml
  printf '\n---\n'
  cat service-generated.yaml
  printf '\n---\n'
  cat pdb-generated.yaml
} > deployment.yaml
```

## 8. Validate and apply

Check the YAML locally; `--dry-run=client` does not require creating resources:

```bash
k apply --dry-run=client -f deployment.yaml
```

Validate against your running cluster's API (no resources created):

```bash
k apply --dry-run=server -f deployment.yaml
```

Create or update all three resources:

```bash
k apply -f deployment.yaml
```

Or, if using separate files:

```bash
k apply -f deployment-generated.yaml
k apply -f service-generated.yaml
k apply -f pdb-generated.yaml
```

With the **original attachment unchanged** (no namespace specified), you can alternatively use:

```bash
mk -p local-k8s kubectl -- apply -n tractor-shengji -f 'k8s.yaml'
```

Only do this after replacing the original placeholder image and ensuring the namespace exists.

## 9. Verify Deployment, Service, PDB, and endpoints

```bash
k get deployments -n "$NS"
k get pods -n "$NS" -l app=tractor-shengji -o wide
k get svc tractor-shengji -n "$NS"
k get pdb tractor-shengji -n "$NS"
k get endpointslices -n "$NS" -l kubernetes.io/service-name=tractor-shengji

k rollout status deployment/tractor-shengji -n "$NS" --timeout=180s
```

If the Deployment is not Ready:

```bash
k describe deployment tractor-shengji -n "$NS"
k get pods -n "$NS" -l app=tractor-shengji
k describe pod POD_NAME -n "$NS"    # Replace POD_NAME
k logs deployment/tractor-shengji -n "$NS" --all-containers=true --tail=100
```

Common causes are a nonexistent/unpullable image, mismatch between `NGINX_PORT` and port 8080, `/healthz` returning 404, low memory limits, or the container not meeting the non-root security settings.

## 10. Access the app using port-forward

```bash
k port-forward -n "$NS" service/tractor-shengji 3000:80
```

Open `http://localhost:3000/` in your browser, then check:

```bash
curl -I http://localhost:3000/
curl -I http://localhost:3000/healthz
curl -I http://localhost:3000/io
```

Expected: homepage `200`, health check `200`, and invalid route `404` (assuming your image includes the previously configured native Next.js 404 and Nginx rules).

Port mapping:

```text
Browser :3000 → kubectl port-forward → Service :80
           → targetPort: http → Pod/Nginx :8080
```

## 11. Update and roll back releases

Push a **new immutable image tag** before applying an update. For example:

```bash
k set image deployment/tractor-shengji \
  web=YOUR_REGISTRY/tractor-shengji:1.0.1 \
  -n "$NS"

k rollout status deployment/tractor-shengji -n "$NS" --timeout=180s
k rollout history deployment/tractor-shengji -n "$NS"
```

If necessary:

```bash
k rollout undo deployment/tractor-shengji -n "$NS"
```

If you manage the Deployment declaratively, **also update the image tag in your YAML** so a later `kubectl apply` doesn't undo the image change.

`maxUnavailable: 0` and `maxSurge: 1` are intended to minimize planned rollout downtime, but cannot guarantee literal zero downtime under all failures or resource constraints. A PDB protects only specific voluntary evictions.

## 12. Command reference

| Task | Command |
| --- | --- |
| Generate Deployment | `k create deployment ... --dry-run=client -o yaml` |
| Generate Service from YAML | `k expose -f deployment-generated.yaml ... --dry-run=client -o yaml` |
| Generate PDB | `k create poddisruptionbudget ... --dry-run=client -o yaml` |
| Validate against API | `k apply --dry-run=server -f deployment.yaml` |
| Deploy resources | `k apply -f deployment.yaml` |
| Check pod status | `k get pods -n "$NS" -o wide` |
| Check rollout | `k rollout status deployment/tractor-shengji -n "$NS"` |
| Check Service | `k get svc tractor-shengji -n "$NS"` |
| Check PDB | `k get pdb tractor-shengji -n "$NS"` |
| Port-forward | `k port-forward -n "$NS" service/tractor-shengji 3000:80` |

### Official references

- [kubectl create Deployment](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_deployment/)
- [kubectl expose](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_expose/)
- [kubectl create PodDisruptionBudget](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_poddisruptionbudget/)
- [Kubernetes Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)
- [PodDisruptionBudgets](https://kubernetes.io/docs/tasks/run-application/configure-pdb/)

**Scope:** This is a command-generation tutorial based on the attached manifest. The code is not evidence that the sample container image exists or that the resources have already been deployed successfully.
