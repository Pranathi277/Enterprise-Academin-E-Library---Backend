variable "aws_region" {
  description = "AWS region for deploying the Enterprise E-Library infrastructure"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project prefix for all AWS resources"
  type        = string
  default     = "archivalia-elibrary"
}

variable "environment" {
  description = "Deployment environment name"
  type        = string
  default     = "production"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "db_username" {
  description = "Master PostgreSQL username"
  type        = string
  default     = "postgres"
}

variable "db_password" {
  description = "Master PostgreSQL password"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "HMAC-SHA256 signing secret shared by API Gateway and microservices"
  type        = string
  sensitive   = true
}

variable "container_registry" {
  description = "ECR or Docker Hub registry prefix (e.g. 123456789012.dkr.ecr.ap-south-1.amazonaws.com)"
  type        = string
  default     = "ghcr.io/pranathi277/archivalia-elibrary"
}
